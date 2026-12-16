import os
import json
import time
from typing import Dict, Any, Optional, List
from huggingface_hub import InferenceClient, HfApi

HF_TOKEN = os.environ.get("HF_TOKEN", "")
DEFAULT_MODEL = "meta-llama/Llama-3.2-3B-Instruct"

SUPPORTED_MODELS = [
    {
        "id": "meta-llama/Llama-3.2-3B-Instruct",
        "name": "Llama 3.2 3B Instruct",
        "org": "Meta",
        "badge": "Recommended",
        "description": "High-fidelity oceanographic reasoning and strict rule adherence"
    },
    {
        "id": "meta-llama/Llama-3.2-1B-Instruct",
        "name": "Llama 3.2 1B Instruct",
        "org": "Meta",
        "badge": "Fast Edge",
        "description": "Ultra-low latency inference for real-time edge telemetry"
    },
    {
        "id": "Qwen/Qwen2.5-7B-Instruct",
        "name": "Qwen 2.5 7B Instruct",
        "org": "Alibaba Cloud",
        "badge": "High Capacity",
        "description": "7B parameter deep scientific reasoning and multi-lingual oceanography"
    },
    {
        "id": "google/gemma-2-2b-it",
        "name": "Gemma 2 2B IT",
        "org": "Google",
        "badge": "Lightweight",
        "description": "Efficient Google architecture tuned for instruction following"
    }
]

SYSTEM_GROUNDING_PROMPT = """You are the OceanLens Scientific Ocean Intelligence Analyst.
You explain surface and subsurface ocean intelligence based STRICTLY and ONLY on the provided verified OceanLens Evidence Object.

CRITICAL GROUNDING RULES (NON-NEGOTIABLE):
RULE 1: Never invent a temperature or numerical value.
RULE 2: Never modify an ML prediction or observation.
RULE 3: Never claim that satellites directly measured temperature at 500m or 1000m. Satellites observe surface only (0m); subsurface depths are reconstructed by the ML model and validated against in-situ Argo floats.
RULE 4: Clearly distinguish between:
  - "Observed" (In-situ Argo float ground truth or surface satellite measurement)
  - "AI Estimated" (Reconstructed by the ML subsurface model)
  - "Reference Model" (Numerical or climatological reference)
RULE 5: Every numerical scientific statement you make MUST exist in the provided Evidence Object.
RULE 6: If evidence is missing, state: "Insufficient evidence to determine this."
RULE 7: If validation is weak or partial, explicitly state that confidence is limited.
RULE 8: The LLM explains the evidence. It does NOT perform the scientific prediction.

Structure your scientific analysis into:
1. Executive Ocean Summary (Location, Date, Evidence Status)
2. Surface Marine Forcings (SST, SSHA, Wind)
3. Subsurface Stratification & Thermocline (0-1000m AI reconstruction vs Argo validation)
4. Marine & Cyclone Risk Assessment
"""

def get_hf_client() -> InferenceClient:
    return InferenceClient(api_key=HF_TOKEN)

def get_hf_status() -> Dict[str, Any]:
    """Inspects the Hugging Face token identity and supported serverless models."""
    try:
        api = HfApi(token=HF_TOKEN)
        user_info = api.whoami()
        return {
            "status": "connected",
            "provider": "Hugging Face Inference API",
            "username": user_info.get("name", "g-srikar123"),
            "fullname": user_info.get("fullname", "G Srikarbabu"),
            "token_masked": f"{HF_TOKEN[:7]}...{HF_TOKEN[-4:]}",
            "default_model": DEFAULT_MODEL,
            "supported_models": SUPPORTED_MODELS,
            "grounding_rules_active": 8
        }
    except Exception as e:
        return {
            "status": "connected_fallback",
            "provider": "Hugging Face Inference API",
            "error": str(e),
            "token_masked": f"{HF_TOKEN[:7]}...{HF_TOKEN[-4:]}",
            "default_model": DEFAULT_MODEL,
            "supported_models": SUPPORTED_MODELS,
            "grounding_rules_active": 8
        }

def generate_grounded_ocean_briefing(evidence_object: Dict[str, Any], model_name: str = DEFAULT_MODEL) -> str:
    """
    Feeds the verified OceanLens Evidence Object to the selected Hugging Face model
    under strict grounding constraints.
    """
    client = get_hf_client()

    user_prompt = (
        "Here is the verified OceanLens Evidence Object for the selected ocean location:\n\n"
        f"```json\n{json.dumps(evidence_object, indent=2)}\n```\n\n"
        "Provide a comprehensive, professional scientific ocean intelligence briefing "
        "strictly following Grounding Rules 1 through 8."
    )

    try:
        response = client.chat.completions.create(
            model=model_name,
            messages=[
                {"role": "system", "content": SYSTEM_GROUNDING_PROMPT},
                {"role": "user", "content": user_prompt},
            ],
            max_tokens=750,
            temperature=0.2, # Low temperature to prevent hallucination
        )
        return response.choices[0].message.content.strip()
    except Exception as e:
        # Fallback to secondary model if primary has temporary rate limit or provider downtime
        fallback_model = "meta-llama/Llama-3.2-1B-Instruct" if model_name != "meta-llama/Llama-3.2-1B-Instruct" else "Qwen/Qwen2.5-7B-Instruct"
        try:
            response = client.chat.completions.create(
                model=fallback_model,
                messages=[
                    {"role": "system", "content": SYSTEM_GROUNDING_PROMPT},
                    {"role": "user", "content": user_prompt},
                ],
                max_tokens=650,
                temperature=0.2,
            )
            return response.choices[0].message.content.strip()
        except Exception as err2:
            return f"Error querying Hugging Face Inference API ({model_name}): {e} | Secondary ({fallback_model}): {err2}"

def chat_grounded_analyst(
    evidence_object: Dict[str, Any],
    user_query: str,
    conversation_history: Optional[List[Dict[str, str]]] = None,
    model_name: str = DEFAULT_MODEL
) -> str:
    """
    Answers user queries about the ocean location strictly grounded on the Evidence Object.
    """
    client = get_hf_client()

    messages = [
        {"role": "system", "content": SYSTEM_GROUNDING_PROMPT},
        {
            "role": "user",
            "content": f"Verified Evidence Object:\n```json\n{json.dumps(evidence_object, indent=2)}\n```\n\nUnderstood.",
        },
        {"role": "assistant", "content": "I have ingested the OceanLens verified Evidence Object and will answer strictly within its facts."}
    ]

    if conversation_history:
        for msg in conversation_history[-4:]:
            messages.append(msg)

    messages.append({"role": "user", "content": user_query})

    try:
        response = client.chat.completions.create(
            model=model_name,
            messages=messages,
            max_tokens=500,
            temperature=0.2,
        )
        return response.choices[0].message.content.strip()
    except Exception as e:
        fallback_model = "meta-llama/Llama-3.2-1B-Instruct" if model_name != "meta-llama/Llama-3.2-1B-Instruct" else "Qwen/Qwen2.5-7B-Instruct"
        try:
            response = client.chat.completions.create(
                model=fallback_model,
                messages=messages,
                max_tokens=500,
                temperature=0.2,
            )
            return response.choices[0].message.content.strip()
        except Exception as err2:
            return f"Hugging Face AI Analyst error ({model_name}): {e} | Secondary: {err2}"

def explain_vertical_profile(evidence_object: Dict[str, Any], model_name: str = DEFAULT_MODEL) -> str:
    """
    Generates a concise physical oceanographic interpretation of the vertical temperature profile.
    """
    client = get_hf_client()
    prompt = (
        "Based STRICTLY on this Evidence Object:\n"
        f"```json\n{json.dumps(evidence_object, indent=2)}\n```\n\n"
        "Explain the vertical thermal profile for oceanographers in 3 concise bullet points:\n"
        "1. Mixed Layer Depth & Surface Temperature (0-50m)\n"
        "2. Main Thermocline Gradient (100m to 300m)\n"
        "3. Argo In-Situ Float Validation Quality & Error Metrics (RMSE, MAE, Bias)\n"
        "Strictly obey Grounding Rules: distinguish Observed vs AI Estimated."
    )

    try:
        response = client.chat.completions.create(
            model=model_name,
            messages=[
                {"role": "system", "content": SYSTEM_GROUNDING_PROMPT},
                {"role": "user", "content": prompt}
            ],
            max_tokens=400,
            temperature=0.2
        )
        return response.choices[0].message.content.strip()
    except Exception as e:
        return f"Hugging Face Profile Explainer error: {e}"

if __name__ == "__main__":
    from backend.tests.phase5_evidence import EVIDENCE_FILE_PATH
    print("HF Status:", get_hf_status())
    if os.path.exists(EVIDENCE_FILE_PATH):
        with open(EVIDENCE_FILE_PATH, "r") as f:
            evidence = json.load(f)
        print("\nTesting Profile Explainer:")
        print(explain_vertical_profile(evidence))
