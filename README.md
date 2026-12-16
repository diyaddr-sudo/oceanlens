# OceanLens

OceanLens estimates how ocean temperature changes with depth, using what can be measured at the surface. It combines sea surface data with an XGBoost model and compares the results with real Argo float profiles.

## Team

OceanLens was built as a team project by:

- [@diyaddr-sudo](https://github.com/diyaddr-sudo)
- G Srikarbabu
- G Kavyasree

## Features

- Global ocean map with search by ocean or sea
- Deep-ocean temperature prediction for chosen coordinates
- Vertical temperature profiles alongside nearby Argo floats
- Data layers for sea surface temperature, sea surface height, wind and chlorophyll
- Optional written briefings and chat through Hugging Face
- Android app project built with Capacitor

## Tech stack

| Part | Tools |
| --- | --- |
| Frontend | React, Vite, Tailwind CSS, Three.js |
| Backend | Python 3.10, FastAPI, SQLAlchemy, SQLite |
| Machine learning | XGBoost, scikit-learn, NumPy, SciPy |
| Mobile | Capacitor (Android) |

## Run it locally

Start the backend from the project root:

```bash
pip install -r requirements.txt
python -m uvicorn backend.main:app --reload --port 8000
```

In a second terminal, start the frontend:

```bash
npm install
npm run dev
```

Open http://localhost:5173. The API documentation is at http://localhost:8000/docs.

### Environment variables

| Name | Purpose |
| --- | --- |
| `HF_TOKEN` | Hugging Face token for the AI briefings and chat |
| `VITE_API_URL` | Backend API address, `/api` by default |

Never commit your tokens.

## Model results

From the saved evaluation in `backend/ml/model/evaluation_metrics.json`, on 8 Argo floats held out for testing:

| MAE | RMSE | R² |
| --- | --- | --- |
| 1.36 °C | 1.97 °C | 0.927 |

Accuracy varies with depth. R² is negative at 200–500 m and 1000–1500 m, and there were no test samples at 1500–2000 m, so treat predictions at those depths with caution.

## Data sources

The project references data from Copernicus Marine, Sentinel-3 OLCI and the Argo programme (Ifremer GDAC). Each provider's own terms apply.
