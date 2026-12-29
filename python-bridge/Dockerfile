FROM python:3.11-slim

ARG INSTALL_TORCH=false
WORKDIR /app

COPY requirements.txt ./
RUN if [ "$INSTALL_TORCH" = "true" ]; then \
      pip install --no-cache-dir -r requirements.txt; \
    fi

COPY server.py smpl_to_gaitlab.py export_gvhmr_json.py README.md ./

RUN useradd --create-home --shell /bin/bash appuser && chown -R appuser:appuser /app
USER appuser

EXPOSE 8765

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD python3 -c "import urllib.request; r = urllib.request.urlopen('http://127.0.0.1:8765/health', timeout=3); assert r.status == 200"

CMD ["python3", "server.py", "--host", "0.0.0.0", "--port", "8765"]
