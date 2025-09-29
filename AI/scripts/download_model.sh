#!/bin/bash

# 모델 다운로드 스크립트
# 사용법: ./scripts/download_model.sh

MODEL_DIR="./models/gguf/base"
MODEL_URL="https://huggingface.co/bartowski/A.X-4.0-Light-7.3B-GGUF/resolve/main/A.X-4.0-Light-7.3B-Q4_K_M.gguf"
MODEL_FILE="model.gguf"

echo "모델 디렉토리 생성..."
mkdir -p "$MODEL_DIR"

if [ -f "$MODEL_DIR/$MODEL_FILE" ]; then
    echo "모델이 이미 존재합니다: $MODEL_DIR/$MODEL_FILE"
    exit 0
fi

echo "모델 다운로드 중..."
echo "URL: $MODEL_URL"
echo "저장 위치: $MODEL_DIR/$MODEL_FILE"

# wget 또는 curl 사용
if command -v wget &> /dev/null; then
    wget -O "$MODEL_DIR/$MODEL_FILE" "$MODEL_URL"
elif command -v curl &> /dev/null; then
    curl -L -o "$MODEL_DIR/$MODEL_FILE" "$MODEL_URL"
else
    echo "ERROR: wget 또는 curl이 필요합니다."
    exit 1
fi

if [ $? -eq 0 ]; then
    echo "모델 다운로드 완료!"
    ls -lh "$MODEL_DIR/$MODEL_FILE"
else
    echo "ERROR: 모델 다운로드 실패"
    exit 1
fi
