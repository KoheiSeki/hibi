from misura.ai.classification import CaptureClassifier, ClarificationGenerator
from misura.ai.embedding import TextEmbedder
from misura.ai.fake_clarification import FakeClarificationGenerator
from misura.ai.fake_classifier import FakeCaptureClassifier
from misura.ai.fake_embedder import FakeTextEmbedder
from misura.ai.fake_review_summary import FakeReviewSummarizer
from misura.ai.jev_classifier import JevCaptureClassifier
from misura.ai.llm_clarification import LlmClarificationGenerator
from misura.ai.llm_review_summary import LlmReviewSummarizer
from misura.ai.provider_embedder import ProviderTextEmbedder
from misura.ai.review_summary import ReviewSummarizer
from misura.core.config import get_settings


def build_capture_classifier() -> CaptureClassifier:
    if get_settings().jev_api_key.get_secret_value().strip():
        return JevCaptureClassifier()
    return FakeCaptureClassifier()


def build_clarification_generator() -> ClarificationGenerator:
    if get_settings().open_ai_api_key.get_secret_value().strip():
        return LlmClarificationGenerator()
    return FakeClarificationGenerator()


def build_text_embedder() -> TextEmbedder:
    if get_settings().open_ai_embedding_api_key.get_secret_value().strip():
        return ProviderTextEmbedder()
    return FakeTextEmbedder()


def build_review_summarizer() -> ReviewSummarizer:
    if get_settings().open_ai_api_key.get_secret_value().strip():
        return LlmReviewSummarizer()
    return FakeReviewSummarizer()
