# KrishiGuard 2.0 — Google Colab Validation Setup Guide

## 1. Upload the Notebook to Google Colab
1. Open [Google Colab](https://colab.research.google.com/).
2. Click **File → Upload notebook** and select `models/notebooks/KrishiGuard_Model_Validation.ipynb`.
3. *(Optional)* To test on GPU, click **Runtime → Change runtime type → T4 GPU** (CPU runtime also works).

## 2. Accessing Approved Model Weights
You have two options in **Cell 3**:
- **Option A (Direct Pinned Download — Default):** Leave `USE_GOOGLE_DRIVE = False`. The notebook downloads M01–M05 directly from their exact pinned Hugging Face revisions into `/content/krishiguard_models` and verifies every file's byte size and SHA-256 checksum.
- **Option B (Google Drive):** Upload your local `models/` folder to Google Drive (`MyDrive/KrishiGuard/models`), set `USE_GOOGLE_DRIVE = True`, and run the cell to mount Drive.

## 3. Run All Cells
Click **Runtime → Run all** to execute top-to-bottom:
- Checks Python, CPU/GPU, RAM, and disk space.
- Installs only missing packages (`timm`, `transformers`, `safetensors`, `pillow`, `huggingface_hub`).
- Verifies SHA-256 checksums for M01–M05.
- Runs sequential inference on M01–M05 (one model at a time, releasing memory after each).

## 4. Export Results
After the last cell finishes, download `colab_validation_results.json` and `colab_validation_report.md` from the Colab **Files** sidebar (left panel).
