$ErrorActionPreference='Stop'
Set-Location -LiteralPath (Split-Path $PSScriptRoot)
pnpm.cmd typecheck
if($LASTEXITCODE){throw 'Type check failed'}
$tag=[Guid]::NewGuid().ToString("N")
$folder=".qa/itch-$tag"
$dist="$folder/site"
pnpm.cmd exec vite build --base ./ --outDir $dist
if($LASTEXITCODE){throw 'Build failed'}
Copy-Item -LiteralPath node_modules/three/LICENSE -Destination "$dist/THREE-LICENSE.txt"
$root=(Resolve-Path $dist).Path
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip=[IO.Path]::Combine((Resolve-Path $folder).Path,'game.zip')
$archive=[IO.Compression.ZipFile]::Open($zip,[IO.Compression.ZipArchiveMode]::Create,[Text.Encoding]::UTF8)
try{
 foreach($entry in Get-ChildItem -LiteralPath $root -Recurse -File){
  $path=$entry.FullName.Substring($root.Length+1).Replace('\','/')
  if($path -cnotmatch '^(index\.html|THREE-LICENSE\.txt|assets/[a-zA-Z0-9_.-]+\.(js|css|jpg))$'){throw "Unexpected file $path"}
  if($entry.Extension -in '.html','.css','.js'){
   $code=Get-Content -LiteralPath $entry.FullName -Raw -Encoding UTF8
   if($code -match '(localhost|127\.0\.0\.1|/node_modules/|@vite/client|src="/assets|href="/assets|sourceMappingURL=)'){throw "Unexpected reference in $path"}
  }
  [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive,$entry.FullName,$path,[IO.Compression.CompressionLevel]::Optimal)|Out-Null
 }
}finally{$archive.Dispose()}
$check=[IO.Compression.ZipFile]::OpenRead($zip)
try{
 $items=@($check.Entries)
 $stats=[ordered]@{
 folder=$folder
 sha256=(Get-FileHash -LiteralPath $zip).Hash
 bytes=(Get-Item -LiteralPath $zip).Length
 raw=($items|Measure-Object -Property Length -Sum).Sum
 count=$items.Count
 maxName=($items.FullName|ForEach-Object {$_.Length}|Measure-Object -Maximum).Maximum
 maxFile=($items|Measure-Object -Property Length -Maximum).Maximum
 files=$items.FullName
 }
 if($items.FullName -cnotcontains 'index.html' -or $stats.raw -gt 500000000 -or $stats.count -gt 1000 -or $stats.maxName -gt 240 -or $stats.maxFile -gt 200000000){throw 'Archive limits exceeded'}
}finally{$check.Dispose()}
Expand-Archive -LiteralPath $zip -DestinationPath "$folder/unpacked/game"
foreach($path in $stats.files){
 if((Get-FileHash -LiteralPath "$dist/$path").Hash -ne (Get-FileHash -LiteralPath "$folder/unpacked/game/$path").Hash){throw "Mismatch $path"}
}
$stats|ConvertTo-Json|Set-Content -Encoding UTF8 .qa/current-build.json
$stats|ConvertTo-Json
