@echo off
for /f "tokens=2" %%p in ('tasklist ^| findstr /i "python.exe"') do taskkill /PID %%p /F
