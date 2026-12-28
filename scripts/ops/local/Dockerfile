# One-shot database migrations for the local stack (scripts/ops/local/compose.yaml).
# Versions match requirements-dev.txt; only what Alembic needs is installed.
FROM python:3.12-slim

WORKDIR /app

RUN pip install --no-cache-dir --upgrade pip==26.2.1 \
    && pip install --no-cache-dir alembic==1.19.0 python-dotenv==1.2.2 "psycopg[binary]==3.3.6" \
    && pip uninstall -y pip setuptools wheel \
    && useradd --uid 10001 --create-home --shell /usr/sbin/nologin horology

COPY alembic.ini .
COPY alembic ./alembic
COPY scripts/ops/local/migrate.py .

ENV PYTHONDONTWRITEBYTECODE=1
USER 10001

CMD ["python", "migrate.py"]
