# syntax=docker/dockerfile:1
# The CallSaathi voice agent: Exotel audio in, OpenAI Realtime, audio out.
# Built from the repo root by docker-compose.yml.
FROM python:3.12-slim
RUN useradd --uid 10001 --create-home saathi && mkdir /data && chown saathi:saathi /data
# agent.py reads the .env in the folder above it; there is none in the
# image, so its settings come from the container's environment, and the
# token it shares with the server from the file the server makes in /data.
WORKDIR /app/backend
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/agent.py backend/call_logic.py backend/call_runner.py backend/speech.py ./
USER saathi
ENV PYTHONUNBUFFERED=1 \
    AGENT_PORT=7860 \
    SAATHI_API_URL=http://server:3000 \
    RECORDINGS_DIR=/data/recordings \
    SECRETS_FILE=/data/secrets.env
EXPOSE 7860
CMD ["python", "agent.py"]
