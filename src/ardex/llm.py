# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
"""Model APIs for the ARDEX assistant (decision 0021): OpenAI-compatible, Anthropic and Google Gemini.

Python standard library only. The OpenAI-compatible adapter also covers open-weight and other providers that
offer that API (GLM, DeepSeek, Kimi, vLLM, Ollama, LiteLLM, Azure OpenAI). Credentials travel only in request
headers, never in URLs. A base URL must be HTTPS, or HTTP to a loopback address (a local model or SSH tunnel).
Provider errors are reduced to sanitized codes; response bodies are never echoed.
"""

import ipaddress
import json
from dataclasses import dataclass, field
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlsplit
from urllib.request import Request, urlopen

from .errors import OfflineError

APIS = ("openai", "anthropic", "google")
DEFAULT_BASE_URLS = {
    "openai": "https://api.openai.com/v1",
    "anthropic": "https://api.anthropic.com",
    "google": "https://generativelanguage.googleapis.com",
}
ANTHROPIC_VERSION = "2023-06-01"
MAX_RESPONSE_BYTES = 8 << 20
TOKEN_FIELDS = ("max_tokens", "max_completion_tokens")


@dataclass(frozen=True)
class Profile:
    name: str
    api: str
    model: str
    base_url: str
    credential: str | None = None
    max_output_tokens: int = 4096
    timeout_seconds: float = 120.0
    token_field: str = "max_tokens"  # OpenAI-compatible only; some OpenAI models need max_completion_tokens.

    def public(self) -> dict:
        return {"name": self.name, "api": self.api, "model": self.model, "endpoint": urlsplit(self.base_url).netloc}


@dataclass(frozen=True)
class ToolCall:
    id: str
    name: str
    arguments: dict
    extra: dict = field(default_factory=dict)  # Provider data that must be sent back (e.g. Gemini signatures).


@dataclass(frozen=True)
class Reply:
    text: str
    tool_calls: list[ToolCall]
    usage: dict
    stop_reason: str | None = None


def base_url(value: str | None, api: str) -> str:
    """Validated base URL: HTTPS anywhere, or HTTP to loopback only; no credentials, query or fragment."""
    url = (value or DEFAULT_BASE_URLS[api]).rstrip("/")
    parts = urlsplit(url)
    if parts.username or parts.password or parts.query or parts.fragment or not parts.hostname:
        raise OfflineError("assistant-base-url-invalid")
    if parts.scheme == "https":
        return url
    if parts.scheme == "http":
        host = parts.hostname
        try:
            loopback = host == "localhost" or ipaddress.ip_address(host).is_loopback
        except ValueError:
            loopback = False
        if loopback:
            return url
    raise OfflineError("assistant-base-url-not-https")


def http_transport(url: str, headers: dict, body: bytes, timeout: float) -> tuple[int, bytes]:
    request = Request(url, data=body, headers=headers, method="POST")  # noqa: S310 - validated https/loopback URL
    try:
        with urlopen(request, timeout=timeout) as response:  # noqa: S310
            return response.status, response.read(MAX_RESPONSE_BYTES + 1)
    except HTTPError as exc:
        return exc.code, b""
    except (URLError, OSError) as exc:
        raise OfflineError("assistant-provider-unreachable") from exc


# ----- OpenAI-compatible chat completions -----
def _openai_request(profile: Profile, key: str | None, system: str, messages: list[dict], tools: list[dict]):
    converted: list[dict] = [{"role": "system", "content": system}]
    for message in messages:
        if message["role"] == "user":
            converted.append({"role": "user", "content": message["text"]})
        elif message["role"] == "assistant":
            entry: dict = {"role": "assistant", "content": message["text"] or None}
            if message["tool_calls"]:
                entry["tool_calls"] = [{"id": call.id, "type": "function", "function": {
                    "name": call.name, "arguments": json.dumps(call.arguments, ensure_ascii=False)}}
                    for call in message["tool_calls"]]
            converted.append(entry)
        else:
            converted.extend({"role": "tool", "tool_call_id": result["id"], "content": result["content"]}
                             for result in message["results"])
    payload: dict = {"model": profile.model, "messages": converted, profile.token_field: profile.max_output_tokens}
    if tools:
        payload["tools"] = [{"type": "function", "function": {
            "name": tool["name"], "description": tool["description"], "parameters": tool["parameters"]}}
            for tool in tools]
    headers = {"Content-Type": "application/json"}
    if key:
        headers["Authorization"] = f"Bearer {key}"
    return f"{profile.base_url}/chat/completions", headers, payload


def _openai_reply(data: dict) -> Reply:
    choice = data["choices"][0]
    message = choice["message"]
    content = message.get("content")
    if isinstance(content, list):
        content = "".join(part.get("text", "") for part in content if isinstance(part, dict))
    calls = []
    for index, call in enumerate(message.get("tool_calls") or []):
        function = call["function"]
        try:
            arguments = json.loads(function.get("arguments") or "{}")
        except (TypeError, ValueError):
            arguments = None
        calls.append(ToolCall(str(call.get("id") or f"call-{index}"), str(function["name"]),
                              arguments if isinstance(arguments, dict) else {"_invalid_arguments": True}))
    usage = data.get("usage") or {}
    return Reply(content or "", calls, {"input_tokens": usage.get("prompt_tokens"),
                                        "output_tokens": usage.get("completion_tokens")}, choice.get("finish_reason"))


# ----- Anthropic messages -----
def _anthropic_request(profile: Profile, key: str | None, system: str, messages: list[dict], tools: list[dict]):
    converted: list[dict] = []
    for message in messages:
        if message["role"] == "user":
            converted.append({"role": "user", "content": message["text"]})
        elif message["role"] == "assistant":
            blocks: list[dict] = [{"type": "text", "text": message["text"]}] if message["text"] else []
            blocks += [{"type": "tool_use", "id": call.id, "name": call.name, "input": call.arguments}
                       for call in message["tool_calls"]]
            converted.append({"role": "assistant", "content": blocks or [{"type": "text", "text": "(no text)"}]})
        else:
            converted.append({"role": "user", "content": [
                {"type": "tool_result", "tool_use_id": result["id"], "content": result["content"]}
                for result in message["results"]]})
    payload: dict = {"model": profile.model, "max_tokens": profile.max_output_tokens, "system": system,
                     "messages": converted}
    if tools:
        payload["tools"] = [{"name": tool["name"], "description": tool["description"],
                             "input_schema": tool["parameters"]} for tool in tools]
    headers = {"Content-Type": "application/json", "anthropic-version": ANTHROPIC_VERSION}
    if key:
        headers["x-api-key"] = key
    return f"{profile.base_url}/v1/messages", headers, payload


def _anthropic_reply(data: dict) -> Reply:
    text, calls = [], []
    for block in data["content"]:
        if block.get("type") == "text":
            text.append(block.get("text", ""))
        elif block.get("type") == "tool_use":
            arguments = block.get("input")
            calls.append(ToolCall(str(block["id"]), str(block["name"]),
                                  arguments if isinstance(arguments, dict) else {"_invalid_arguments": True}))
    usage = data.get("usage") or {}
    return Reply("".join(text), calls, {"input_tokens": usage.get("input_tokens"),
                                        "output_tokens": usage.get("output_tokens")}, data.get("stop_reason"))


# ----- Google Gemini generateContent -----
def _google_request(profile: Profile, key: str | None, system: str, messages: list[dict], tools: list[dict]):
    contents: list[dict] = []
    for message in messages:
        if message["role"] == "user":
            contents.append({"role": "user", "parts": [{"text": message["text"]}]})
        elif message["role"] == "assistant":
            parts: list[dict] = [{"text": message["text"]}] if message["text"] else []
            for call in message["tool_calls"]:
                part: dict = {"functionCall": {"name": call.name, "args": call.arguments}}
                if call.extra.get("thoughtSignature"):
                    part["thoughtSignature"] = call.extra["thoughtSignature"]
                parts.append(part)
            contents.append({"role": "model", "parts": parts or [{"text": "(no text)"}]})
        else:
            contents.append({"role": "user", "parts": [
                {"functionResponse": {"name": result["name"], "response": {"content": result["content"]}}}
                for result in message["results"]]})
    payload: dict = {"systemInstruction": {"parts": [{"text": system}]}, "contents": contents,
                     "generationConfig": {"maxOutputTokens": profile.max_output_tokens}}
    if tools:
        payload["tools"] = [{"functionDeclarations": [
            {"name": tool["name"], "description": tool["description"], "parameters": tool["parameters"]}
            for tool in tools]}]
    headers = {"Content-Type": "application/json"}
    if key:
        headers["x-goog-api-key"] = key
    return f"{profile.base_url}/v1beta/models/{quote(profile.model, safe='')}:generateContent", headers, payload


def _google_reply(data: dict) -> Reply:
    candidate = (data.get("candidates") or [{}])[0]
    text, calls = [], []
    for index, part in enumerate((candidate.get("content") or {}).get("parts") or []):
        if part.get("thought"):
            continue
        if "text" in part:
            text.append(part["text"])
        elif "functionCall" in part:
            call = part["functionCall"]
            arguments = call.get("args") or {}
            extra = {"thoughtSignature": part["thoughtSignature"]} if part.get("thoughtSignature") else {}
            calls.append(ToolCall(str(call.get("id") or f"call-{index}"), str(call["name"]),
                                  arguments if isinstance(arguments, dict) else {"_invalid_arguments": True}, extra))
    usage = data.get("usageMetadata") or {}
    return Reply("".join(text), calls, {"input_tokens": usage.get("promptTokenCount"),
                                        "output_tokens": usage.get("candidatesTokenCount")},
                 candidate.get("finishReason"))


ADAPTERS = {
    "openai": (_openai_request, _openai_reply),
    "anthropic": (_anthropic_request, _anthropic_reply),
    "google": (_google_request, _google_reply),
}


def complete(profile: Profile, key: str | None, system: str, messages: list[dict], tools: list[dict], *,
             transport=http_transport) -> Reply:
    """One model call. `messages` use ARDEX's neutral form: user {text}, assistant {text, tool_calls},
    tool {results: [{id, name, content}]}."""
    build, parse = ADAPTERS[profile.api]
    url, headers, payload = build(profile, key, system, messages, tools)
    status, raw = transport(url, headers, json.dumps(payload, ensure_ascii=False).encode("utf-8"),
                            profile.timeout_seconds)
    if status in (401, 403):
        raise OfflineError("assistant-provider-denied")
    if status == 429:
        raise OfflineError("assistant-provider-rate-limited")
    if status != 200:
        raise OfflineError(f"assistant-provider-http-{int(status)}")
    if len(raw) > MAX_RESPONSE_BYTES:
        raise OfflineError("assistant-provider-response-too-large")
    try:
        return parse(json.loads(raw))
    except (ValueError, KeyError, IndexError, TypeError, AttributeError) as exc:
        raise OfflineError("assistant-provider-invalid-response") from exc
