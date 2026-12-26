FROM python:3.11-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    libgomp1 \
    libglib2.0-0 \
    libgl1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY sricare_xgboost/requirements.txt ./sricare_xgboost/requirements.txt
RUN pip install --no-cache-dir --default-timeout=300 --retries=5 -r ./sricare_xgboost/requirements.txt

COPY data ./data
COPY sricare_xgboost ./sricare_xgboost

WORKDIR /app/sricare_xgboost
EXPOSE 8001

CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8001"]
