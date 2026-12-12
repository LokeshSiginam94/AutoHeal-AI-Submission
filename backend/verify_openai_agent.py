from __future__ import annotations

import asyncio
import os

from pydantic import BaseModel
from openai import AsyncOpenAI

from agents import (
    Agent,
    Runner,
    RunConfig,
    OpenAIResponsesModel,
)

from app.core.config import get_settings


class ConnectivityResult(BaseModel):

    status: str
    component: str


def load_openai_configuration():

    settings = get_settings()

    api_key = None
    model_name = None

    for name in type(settings).model_fields:

        normalized = name.lower()

        value = getattr(settings, name)

        if (
            "openai" in normalized
            and "key" in normalized
        ):

            if hasattr(value, "get_secret_value"):

                value = value.get_secret_value()

            if isinstance(value, str) and value.strip():

                api_key = value.strip()

        if (
            "openai" in normalized
            and "model" in normalized
            and isinstance(value, str)
            and value.strip()
        ):

            model_name = value.strip()

    api_key = (
        api_key
        or os.getenv("OPENAI_API_KEY")
    )

    model_name = (
        model_name
        or os.getenv("OPENAI_MODEL")
        or "gpt-4.1-mini"
    )

    if not api_key:

        raise RuntimeError(
            "OPENAI_API_KEY is not configured."
        )

    return api_key, model_name


async def main():

    print("=" * 60)
    print("AUTOHEAL AI - LIVE OPENAI AGENT TEST")
    print("=" * 60)

    api_key, model_name = (
        load_openai_configuration()
    )

    print("OPENAI API KEY: CONFIGURED")
    print("OPENAI MODEL:", model_name)
    print("AGENTS SDK: READY")

    client = AsyncOpenAI(
        api_key=api_key,
        timeout=30.0,
        max_retries=0,
    )

    try:

        model = OpenAIResponsesModel(
            model=model_name,
            openai_client=client,
        )

        agent = Agent(
            name="AutoHeal Connectivity Agent",
            instructions=(
                "You are a connectivity verification agent. "
                "Return status as 'ready' and component "
                "as 'autoheal-recovery'. "
                "Do not perform any external actions."
            ),
            model=model,
            output_type=ConnectivityResult,
        )

        print()
        print("SENDING LIVE OPENAI REQUEST...")

        result = await asyncio.wait_for(
            Runner.run(
                agent,
                input="Verify AutoHeal agent connectivity.",
                max_turns=1,
                run_config=RunConfig(
                    tracing_disabled=True,
                ),
            ),
            timeout=45,
        )

        output = result.final_output

        assert isinstance(
            output,
            ConnectivityResult,
        )

        assert output.status == "ready"

        assert (
            output.component
            == "autoheal-recovery"
        )

        print()
        print("LIVE OPENAI RESPONSE: PASS")
        print("STRUCTURED OUTPUT: PASS")
        print("AGENT STATUS:", output.status)
        print("COMPONENT:", output.component)

        print()
        print("=" * 60)
        print("OPENAI AGENT CONNECTIVITY: PASS")
        print("DATABASE RECORDS MODIFIED: NO")
        print("CUSTOMER DATA TRANSMITTED: NO")
        print("PAYMENT REQUESTS: NO")
        print("=" * 60)

    finally:

        await client.close()


if __name__ == "__main__":

    asyncio.run(main())