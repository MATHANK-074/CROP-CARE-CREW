# KrishiGuard 2.0 — Model Class Coverage Report (Recovered)

| Model ID | Name | Classifier Classes | Mapping Status | Source |
|---|---|---|---|---|
| **M01** | Groundnut ResNet50 | `5` | `VERIFIED` | `models/groundnut_resnet50/config.json` (`classes`) |
| **M02** | Rice EfficientNet-B0 | `17` | `VERIFIED` | `models/rice_efficientnet_b0/config.json` (`label_names`) |
| **M03** | Agriculture ViT-Tiny | `20` | `VERIFIED` | `models/agriculture_vit/config.json` (`id2label`) |
| **M04** | AgroMind NFNet-F1 | `88` | `VERIFIED` | `models/agromind_nfnet_f1/config.json` (`class_names`) |
| **M05** | Mesabo ResNet50 | `38` | `VERIFIED` | `models/mesabo_resnet50/config.json` (`id2label`) |

> **Note on M04:** `labels.txt` only contains 38 legacy PlantVillage labels, whereas `config.json` (`class_names`) contains all 88 ordered classes matching `head.fc.weight` `[88, 3072]`.
