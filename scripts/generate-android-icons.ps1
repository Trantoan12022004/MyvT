# Tự động tạo bộ icon Doraemon cho Android (mipmap-mdpi -> mipmap-xxxhdpi) từ doraemon-mascot.png
Add-Type -AssemblyName System.Drawing

$projectRoot = Split-Path -Parent $PSScriptRoot
$sourceIcon = Join-Path $projectRoot "public\assets\doraemon\doraemon-mascot.png"
$resRoot = Join-Path $projectRoot "android\app\src\main\res"

if (-not (Test-Path $sourceIcon)) {
  Write-Error "Không tìm thấy ảnh nguồn: $sourceIcon"
  exit 1
}

$srcImage = [System.Drawing.Image]::FromFile($sourceIcon)

function Save-ResizedIcon {
  param(
    [string]$OutPath,
    [int]$Size,
    [double]$PaddingRatio = 0.08,
    [bool]$RoundBg = $false
  )

  $bmp = New-Object System.Drawing.Bitmap($Size, $Size)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality

  # Nền xanh bầu trời Doraemon dịu nhẹ
  $bgColor = [System.Drawing.Color]::FromArgb(255, 230, 245, 254)
  if ($RoundBg) {
    $g.Clear([System.Drawing.Color]::Transparent)
    $brush = New-Object System.Drawing.SolidBrush($bgColor)
    $g.FillEllipse($brush, 0, 0, $Size - 1, $Size - 1)
    $brush.Dispose()
  } else {
    $g.Clear($bgColor)
  }

  $pad = [int]([Math]::Round($Size * $PaddingRatio))
  $drawSize = $Size - ($pad * 2)
  $g.DrawImage($srcImage, $pad, $pad, $drawSize, $drawSize)

  $g.Dispose()
  $bmp.Save($OutPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
}

$launcherSizes = @{
  "mipmap-mdpi"    = 48
  "mipmap-hdpi"    = 72
  "mipmap-xhdpi"   = 96
  "mipmap-xxhdpi"  = 144
  "mipmap-xxxhdpi" = 192
}

$foregroundSizes = @{
  "mipmap-mdpi"    = 108
  "mipmap-hdpi"    = 162
  "mipmap-xhdpi"   = 216
  "mipmap-xxhdpi"  = 324
  "mipmap-xxxhdpi" = 432
}

foreach ($folder in $launcherSizes.Keys) {
  $dir = Join-Path $resRoot $folder
  if (Test-Path $dir) {
    $size = $launcherSizes[$folder]
    Save-ResizedIcon -OutPath (Join-Path $dir "ic_launcher.png") -Size $size -PaddingRatio 0.08 -RoundBg $false
    Save-ResizedIcon -OutPath (Join-Path $dir "ic_launcher_round.png") -Size $size -PaddingRatio 0.10 -RoundBg $true

    $fgSize = $foregroundSizes[$folder]
    Save-ResizedIcon -OutPath (Join-Path $dir "ic_launcher_foreground.png") -Size $fgSize -PaddingRatio 0.22 -RoundBg $false
  }
}

$srcImage.Dispose()
Write-Output "Đã tạo xong bộ icon Doraemon cho Android mipmap!"
