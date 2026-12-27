const { execFile } = require('node:child_process');
const path = require('node:path');

// Windows PowerShell exposes the built-in WinRT recognizer. Only the fixed
// script goes on the command line. Image bytes travel over stdin in memory.
const recognize = `
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType=WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Foundation, ContentType=WindowsRuntime]
$null = [Windows.Graphics.Imaging.SoftwareBitmap, Windows.Foundation, ContentType=WindowsRuntime]

$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and
    $_.GetParameters()[0].ParameterType.Name -like 'IAsyncOperation?1'
} | Select-Object -First 1

function Wait-OcrOperation($operation, [type]$resultType) {
    $task = $asTask.MakeGenericMethod($resultType).Invoke($null, @($operation))
    return $task.GetAwaiter().GetResult()
}

$engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
if (!$engine) { throw 'No Windows OCR language installed' }
$bytes = [Convert]::FromBase64String([Console]::In.ReadToEnd())
$memory = [IO.MemoryStream]::new($bytes)
$stream = [IO.WindowsRuntimeStreamExtensions]::AsRandomAccessStream($memory)
$decoder = Wait-OcrOperation ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
$decode = $decoder.GetSoftwareBitmapAsync(
    [Windows.Graphics.Imaging.BitmapPixelFormat]::Bgra8,
    [Windows.Graphics.Imaging.BitmapAlphaMode]::Ignore
)
$bitmap = Wait-OcrOperation $decode ([Windows.Graphics.Imaging.SoftwareBitmap])
$result = Wait-OcrOperation ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
foreach ($line in $result.Lines) { [Console]::WriteLine($line.Text) }
`;

function readWindowsScreenText(image, signal) {
    if (process.platform !== 'win32') throw new Error('NVIDIA image analysis is unavailable. Type the question or try again later.');
    signal.throwIfAborted();
    const executable = path.join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    return new Promise((resolve, reject) => {
        const child = execFile(executable, ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', recognize], {
            windowsHide: true,
            timeout: 12000,
            signal,
        }, (error, stdout) => {
            if (signal.aborted) return reject(signal.reason);
            if (error) return reject(new Error('Windows could not read the screen. Check the installed OCR language or type the question.'));
            resolve(stdout.trim());
        });
        child.stdin?.on('error', () => reject(new Error('Could not send the screenshot to Windows text recognition.')));
        child.stdin?.end(image, 'ascii');
    });
}

module.exports = { readWindowsScreenText };
