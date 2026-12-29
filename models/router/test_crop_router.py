"""Unit tests for CropDiseaseRouter (mocked inference; no real model weights loaded)."""

import io
import unittest
from unittest.mock import patch
from PIL import Image

from models.router.crop_router import CropDiseaseRouter


def _make_png_bytes() -> bytes:
    buf = io.BytesIO()
    img = Image.new("RGB", (64, 64), color=(34, 139, 34))
    px = img.load()
    for y in range(64):
        for x in range(64):
            if (x + y) % 2 == 0:
                px[x, y] = (80, 190, 75)
    img.save(buf, format="PNG")
    return buf.getvalue()


class TestCropDiseaseRouter(unittest.TestCase):
    def setUp(self) -> None:
        self.router = CropDiseaseRouter()
        self.valid_img = _make_png_bytes()

    def test_crop_routing_preferred(self) -> None:
        self.assertEqual(self.router.select_model_for_crop("tomato")[0], "M05")
        self.assertEqual(self.router.select_model_for_crop("potato")[0], "M05")
        self.assertEqual(self.router.select_model_for_crop("maize")[0], "M05")
        self.assertEqual(self.router.select_model_for_crop("corn")[0], "M05")

    def test_retired_crops_not_routed(self) -> None:
        for retired in ("rice", "sugarcane", "groundnut"):
            mid, _warnings = self.router.select_model_for_crop(retired)
            self.assertIsNone(mid)

    def test_unsupported_crop(self) -> None:
        res = self.router.predict("turmeric", self.valid_img)
        self.assertEqual(res["status"], "UNSUPPORTED_CROP")
        self.assertEqual(res["uncertainty_status"], "EXPERT_REFERRAL_REQUIRED")

    def test_invalid_and_corrupted_image(self) -> None:
        res = self.router.predict("rice", b"not-an-image")
        self.assertEqual(res["status"], "INVALID_IMAGE")
        self.assertEqual(res["uncertainty_status"], "INVALID_INPUT")

    def test_mocked_prediction_response_structure(self) -> None:
        mock_preds = [
            {"class_index": 29, "disease": "Tomato___Early_blight", "raw_score": 0.91},
            {"class_index": 30, "disease": "Tomato___Late_blight", "raw_score": 0.06},
            {"class_index": 37, "disease": "Tomato___healthy", "raw_score": 0.03},
        ]
        with patch.object(self.router, "_run_full_probs", return_value=(mock_preds, 12.5)):
            res = self.router.predict("tomato", self.valid_img)
        for key in (
            "status", "crop", "disease", "class_index", "model_id",
            "model_version", "raw_model_score", "top_predictions",
            "inference_time_ms", "uncertainty_status", "validation_status", "warnings",
        ):
            self.assertIn(key, res)
        self.assertEqual(res["status"], "SUCCESS")
        self.assertEqual(res["model_id"], "M05")
        self.assertEqual(res["disease"], "Tomato___Early_blight")
        self.assertEqual(res["validation_status"], "EXPERIMENTAL_LOCAL_SCREENING")

    def test_crop_mismatch_rejected(self) -> None:
        mock_preds = [
            {"class_index": 4, "disease": "Blueberry___healthy", "raw_score": 0.99},
            {"class_index": 37, "disease": "Tomato___healthy", "raw_score": 0.01},
        ]
        with patch.object(self.router, "_run_full_probs", return_value=(mock_preds, 12.5)):
            res = self.router.predict("tomato", self.valid_img)
        self.assertEqual(res["status"], "CROP_MISMATCH")
        self.assertIsNone(res["disease"])

    def test_capability_classification_binary_vs_specific(self) -> None:
        self.assertEqual(
            self.router.classify_detection_type("Cucumber__diseased", ["Cucumber__diseased", "Cucumber__healthy"]),
            "BINARY_HEALTH_SCREENING",
        )
        self.assertEqual(
            self.router.classify_detection_type("Tomato___healthy", ["Tomato___Early_blight", "Tomato___healthy"]),
            "SPECIFIC_DISEASE_CLASSIFICATION",
        )

    def test_model_loading_failure_handled(self) -> None:
        with patch.object(self.router, "_run_full_probs", side_effect=RuntimeError("Simulated load failure")):
            res = self.router.predict("tomato", self.valid_img)
        self.assertEqual(res["status"], "INFERENCE_ERROR")
        self.assertEqual(res["uncertainty_status"], "EXPERT_REFERRAL_REQUIRED")


if __name__ == "__main__":
    unittest.main()
