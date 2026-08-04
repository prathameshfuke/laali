Add-Type -AssemblyName System.Drawing

$srcPath = "d:\Project\laali\public\icon.png"
$srcImg = [System.Drawing.Image]::FromFile($srcPath)
Write-Host "Source image dimensions: $($srcImg.Width) x $($srcImg.Height)"

$creamColor = [System.Drawing.ColorTranslator]::FromHtml("#FBF3E8")

function Generate-SolidIcon {
    param(
        [string]$outputPath,
        [int]$size
    )

    $bitmap = New-Object System.Drawing.Bitmap($size, $size)
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)

    # Enable high quality rendering
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality

    # Fill solid cream background #FBF3E8
    $brush = New-Object System.Drawing.SolidBrush($creamColor)
    $graphics.FillRectangle($brush, 0, 0, $size, $size)
    $brush.Dispose()

    # Draw source icon scaled to fill 85% of container with padding
    $padding = [int]($size * 0.08)
    $drawSize = $size - ($padding * 2)
    $graphics.DrawImage($srcImg, $padding, $padding, $drawSize, $drawSize)

    $bitmap.Save($outputPath, [System.Drawing.Imaging.ImageFormat]::Png)
    $graphics.Dispose()
    $bitmap.Dispose()

    Write-Host "Generated icon at $outputPath ($size x $size)"
}

Generate-SolidIcon -outputPath "d:\Project\laali\public\apple-touch-icon.png" -size 180
Generate-SolidIcon -outputPath "d:\Project\laali\public\icon-180.png" -size 180
Generate-SolidIcon -outputPath "d:\Project\laali\public\icon-192.png" -size 192
Generate-SolidIcon -outputPath "d:\Project\laali\public\icon-512.png" -size 512

$srcImg.Dispose()
