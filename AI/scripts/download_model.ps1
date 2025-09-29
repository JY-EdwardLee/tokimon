# PowerShell 모델 다운로드 스크립트 (Windows용)
# 사용법: .\scripts\download_model.ps1

$MODEL_DIR = ".\models\gguf\base"
$MODEL_URL = "https://huggingface.co/bartowski/A.X-4.0-Light-7.3B-GGUF/resolve/main/A.X-4.0-Light-7.3B-Q4_K_M.gguf"
$MODEL_FILE = "model.gguf"
$FULL_PATH = "$MODEL_DIR\$MODEL_FILE"

Write-Host "모델 디렉토리 생성..."
New-Item -ItemType Directory -Force -Path $MODEL_DIR | Out-Null

if (Test-Path $FULL_PATH) {
    Write-Host "모델이 이미 존재합니다: $FULL_PATH"
    exit 0
}

Write-Host "모델 다운로드 중..."
Write-Host "URL: $MODEL_URL"
Write-Host "저장 위치: $FULL_PATH"

try {
    Invoke-WebRequest -Uri $MODEL_URL -OutFile $FULL_PATH -UseBasicParsing
    Write-Host "모델 다운로드 완료!"
    Get-ChildItem $FULL_PATH | Format-List Name, Length, LastWriteTime
} catch {
    Write-Error "모델 다운로드 실패: $_"
    exit 1
}
