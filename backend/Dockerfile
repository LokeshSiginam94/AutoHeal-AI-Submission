
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PORT=8000

WORKDIR /app

RUN groupadd --system autoheal \
    && useradd --system \
       --gid autoheal \
       --create-home autoheal

COPY requirements.txt .

RUN python -m pip install --no-cache-dir \
    -r requirements.txt

COPY app ./app

COPY run_recovery_worker.py .
COPY start_hosted_worker.sh .

RUN sed -i 's/\r$//' start_hosted_worker.sh \
    && chmod +x start_hosted_worker.sh \
    && chown -R autoheal:autoheal /app

USER autoheal

EXPOSE 8000

CMD ["sh", "-c", "exec python -m uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
