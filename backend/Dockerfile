# MyDeck API image. The same image runs on the free cloud host now
# and on the home server later.
FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PORT=8000

WORKDIR /app

COPY requirements.txt .
RUN pip install -r requirements.txt

COPY . .

# Collect admin/static files at build time with production storage settings.
# The values here are throwaway: real ones come from the host at run time.
RUN DEBUG=false SECRET_KEY=build-only DATABASE_URL=sqlite:////tmp/build.sqlite3 \
    python manage.py collectstatic --noinput

RUN useradd --create-home mydeck && chmod +x docker-entrypoint.sh \
    && mkdir -p /app/media && chown mydeck /app/media
USER mydeck

EXPOSE 8000
ENTRYPOINT ["./docker-entrypoint.sh"]
