"""Focused unit tests for CD2.3A strict crop+disease scorer."""

from __future__ import annotations

from models.tests.cd2_3a_strict_scorer import (
    parse_prediction_crop_and_disease,
    score_predictions,
)


def run() -> None:
    # 1. Wrong-crop prediction must be marked INCORRECT (even if disease matches!)
    assert parse_prediction_crop_and_disease("M05_mesabo_224", "Potato___Late_blight") == ("potato", "late_blight")
    assert parse_prediction_crop_and_disease("V3-M01_tomato_224", "Late Blight") == ("tomato", "late_blight")

    records = [
        {
            "ground_truth": "tomato_late_blight",
            "preds": {"M05_mesabo_224": {"top1": {"label": "Potato___Late_blight", "score": 0.91}}},
        },
        {
            "ground_truth": "tomato_healthy",
            "preds": {"M05_mesabo_224": {"top1": {"label": "Tomato___Early_blight", "score": 0.80}}},
        },
        {
            "ground_truth": "negative_soil",
            "preds": {"M05_mesabo_224": {"top1": {"label": "Tomato___healthy", "score": 0.60}}},
        },
    ]

    res = score_predictions(records, "M05_mesabo_224", "tomato", confidence_threshold=0.45)
    assert res["overall_accuracy"] == 0.0
    assert res["wrong_crop_errors"] == 1
    assert res["macro_f1"] == 0.0
    assert res["healthy_to_disease_fpr"] == 1.0
    assert res["threshold_status"] == "EXPERIMENTAL_UNCALIBRATED"
    assert res["high_confidence_wrong_ge_0_70"] == 2
    assert res["unknown_image_false_acceptance_at_0_45"] == 1.0

    # 2. Missing healthy GT -> UNAVAILABLE (not 0)
    no_healthy = [records[0]]
    res2 = score_predictions(no_healthy, "M05_mesabo_224", "tomato")
    assert res2["healthy_to_disease_fpr"] == "UNAVAILABLE"

    print("PASS: All CD2.3A strict scorer unit tests passed.")


if __name__ == "__main__":
    run()
