"""Unit tests for KnowledgeEngine."""

import unittest
from models.knowledge.knowledge_engine import KnowledgeEngine


class TestKnowledgeEngine(unittest.TestCase):
    def setUp(self) -> None:
        self.engine = KnowledgeEngine()

    def test_rice_leaf_blast_ta(self) -> None:
        res = self.engine.retrieve("rice", "Leaf Blast", language="ta")
        self.assertEqual(res["knowledge_status"], "KNOWLEDGE_AVAILABLE")
        self.assertEqual(res["disease_information"]["disease_id"], "rice_leaf_blast")
        self.assertTrue(res["expert_referral_required"])

    def test_maize_common_rust(self) -> None:
        res = self.engine.retrieve("corn", "Corn___Common_Rust")
        self.assertEqual(res["knowledge_status"], "KNOWLEDGE_AVAILABLE")
        self.assertEqual(res["disease_information"]["disease_id"], "maize_common_rust")

    def test_healthy_rice_no_pesticide(self) -> None:
        res = self.engine.retrieve("rice", "Healthy")
        self.assertEqual(res["knowledge_status"], "KNOWLEDGE_AVAILABLE")
        self.assertFalse(res["expert_referral_required"])

    def test_withheld_on_crop_mismatch(self) -> None:
        res = self.engine.retrieve("maize", "Rice_Blast Disease", prediction_status="CROP_MISMATCH")
        self.assertEqual(res["knowledge_status"], "WITHHELD_UNSAFE_PREDICTION")
        self.assertIsNone(res["disease_information"])

    def test_unknown_disease_returns_unavailable(self) -> None:
        res = self.engine.retrieve("turmeric", "Leaf Spot")
        self.assertEqual(res["knowledge_status"], "KNOWLEDGE_UNAVAILABLE")


if __name__ == "__main__":
    unittest.main()
