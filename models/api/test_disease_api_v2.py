"""Mocked API tests for Disease Inference API V2 (requires fastapi + httpx)."""

import io
import unittest
from unittest.mock import patch
from PIL import Image
from fastapi.testclient import TestClient

from models.api.disease_api_v2 import app, router


def _png_bytes() -> bytes:
    buf = io.BytesIO()
    img = Image.new("RGB", (64, 64), (24, 110, 32))
    px = img.load()
    for y in range(64):
        for x in range(64):
            if (x + y) % 2 == 0:
                px[x, y] = (70, 175, 65)
    img.save(buf, format="PNG")
    return buf.getvalue()


class TestDiseaseApiV2(unittest.TestCase):
    def setUp(self) -> None:
        self.client = TestClient(app)
        self.img = _png_bytes()

    def test_health(self) -> None:
        r = self.client.get("/api/v2/disease/health")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["status"], "ok")

    def test_models_and_crops(self) -> None:
        self.assertEqual(self.client.get("/api/v2/disease/models").status_code, 200)
        self.assertEqual(self.client.get("/api/v2/disease/supported-crops").status_code, 200)

    def test_predict_tomato_mocked(self) -> None:
        mock_preds = [{"class_index": 29, "disease": "Tomato___Early_blight", "raw_score": 0.9}]
        with patch.object(router, "_run_full_probs", return_value=(mock_preds, 10.0)):
            r = self.client.post("/api/v2/disease/predict", data={"crop": "tomato"}, files={"image": ("leaf.png", self.img, "image/png")})
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["model_id"], "M05")
        self.assertEqual(r.json()["validation_status"], "EXPERIMENTAL_LOCAL_SCREENING")

    def test_cross_crop_mismatch_rejected(self) -> None:
        cases = [
            ("tomato", "Apple___Black_rot", "Tomato___Early_blight"),
            ("potato", "Grape___Black_rot", "Potato___Late_blight"),
            ("apple", "Blueberry___healthy", "Apple___healthy"),
        ]
        for crop, pred, own_label in cases:
            mock_preds = [
                {"class_index": 0, "disease": pred, "raw_score": 0.99},
                {"class_index": 1, "disease": own_label, "raw_score": 0.01},
            ]
            with patch.object(router, "_run_full_probs", return_value=(mock_preds, 10.0)):
                r = self.client.post("/api/v2/disease/predict", data={"crop": crop}, files={"image": ("leaf.png", self.img, "image/png")})
            self.assertEqual(r.status_code, 200)
            body = r.json()
            self.assertEqual(body["status"], "CROP_MISMATCH")
            self.assertIsNone(body["disease"])
            self.assertTrue(body["expert_referral_required"])

    def test_unsupported_turmeric(self) -> None:
        r1 = self.client.post("/api/v2/disease/predict", data={"crop": "turmeric"}, files={"image": ("leaf.png", self.img, "image/png")})
        self.assertEqual(r1.status_code, 422)

    def test_corrupted_image_and_missing_crop(self) -> None:
        r1 = self.client.post("/api/v2/disease/predict", data={"crop": "tomato"}, files={"image": ("bad.png", b"corrupt", "image/png")})
        self.assertEqual(r1.status_code, 400)
        r2 = self.client.post("/api/v2/disease/predict", files={"image": ("leaf.png", self.img, "image/png")})
        self.assertEqual(r2.status_code, 422)


if __name__ == "__main__":
    unittest.main()
