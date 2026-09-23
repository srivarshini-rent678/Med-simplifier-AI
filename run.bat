@echo off
echo Starting MedSimplifier Server...
echo Make sure you have installed the requirements using: pip install -r requirements.txt
echo The app will open in your default browser at http://127.0.0.1:8000
echo.
echo Press Ctrl+C to stop the server.
echo.
start http://127.0.0.1:8000
py -m uvicorn app.main:app --reload
