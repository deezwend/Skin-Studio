param([Parameter(Mandatory)][string]$InstallDir, [Parameter(Mandatory)][string]$Setup)
$ErrorActionPreference='Stop'
$exe=Join-Path $InstallDir 'Skin Studio.exe'
if (!$env:SKIN_STUDIO_PROFILE -or !(Test-Path -LiteralPath $exe) -or ($InstallDir -ne (Split-Path -Parent $env:SKIN_STUDIO_DATA))) { throw "Expected isolated install" }
function Start-StudioTest {
  $info=[Diagnostics.ProcessStartInfo]::new($exe,'--background-test')
  $info.UseShellExecute=$false
  $info.CreateNoWindow=$true
  $info.WindowStyle='Hidden'
  $info.RedirectStandardInput=$true
  return [Diagnostics.Process]::Start($info)
}
function Get-StudioServer([int]$Owner){
  $timer=[Diagnostics.Stopwatch]::StartNew()
  while($timer.Elapsed.TotalSeconds -lt 16){
    $child=Get-CimInstance Win32_Process -Filter "Name='node.exe' AND ParentProcessId=$Owner" | Where-Object ExecutablePath -eq (Join-Path $InstallDir 'node.exe') | Select-Object -First 1
    if($child){
      $line=netstat.exe -ano -p tcp | Select-String ("127\.0\.0\.1:(\d+)\s+\S+\s+LISTENING\s+"+$child.ProcessId+"\s*$") | Select-Object -First 1
      if($line){return @{Id=$child.ProcessId;Port=$line.Matches[0].Groups[1].Value}}
    }
    Start-Sleep -Milliseconds 100
  }
  throw "Missing server"
}
function Assert-StudioStopped($Server){
  Start-Sleep -Milliseconds 900
  if((Get-Process -Id $Server.Id -ErrorAction SilentlyContinue) -or ([Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners() | Where-Object { $_.ToString() -eq "127.0.0.1:$($Server.Port)" })){throw "Orphan server"}
}
$app=Start-StudioTest
try{
 $first=Get-StudioServer $app.Id
 $log="$InstallDir-busy.log"
 $info=[Diagnostics.ProcessStartInfo]::new($Setup)
 $info.UseShellExecute=$false
 $info.CreateNoWindow=$true
 foreach($arg in @('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART','/PORTABLE=1',"/DIR=$InstallDir","/LOG=$log")){
   $info.ArgumentList.Add($arg)
 }
 $installer=[Diagnostics.Process]::Start($info)
 if(!$installer.WaitForExit(20000) -or $installer.ExitCode -ne 7){throw "Expected installer preflight rejection"}
 if((Get-Content -LiteralPath $log -Raw) -match 'Starting the installation process'){throw "Installer modified a running app"}
 $second=Start-StudioTest
 try{if(!$second.WaitForExit(4000) -or $second.ExitCode -ne 0){throw "Second app did not exit"}}finally{if(!$second.HasExited){$second.StandardInput.Close()}}
 $node=Get-Process -Id $first.Id
 if($node.Path -ne (Join-Path $InstallDir 'node.exe')){throw "Unexpected process"}
 $node.Kill()
 $node.WaitForExit()
 $next=Get-StudioServer $app.Id
 if($next.Port -ne $first.Port -or $next.Id -eq $first.Id){throw "Unexpected restart"}
 $endpoint="http://127.0.0.1:$($next.Port)"
 $projects=Invoke-RestMethod -NoProxy -Uri "$endpoint/api"
 if($projects[0].revision -ne 2){throw "Lost project"}
 Invoke-RestMethod -NoProxy -Method Post -Uri "$endpoint/api" -Headers @{Origin=$endpoint} -ContentType 'application/json' -Body '{"cmd":"settings","theme":"emerald"}' | Out-Null
}finally{
 if(!$app.HasExited){$app.StandardInput.Close()}
 if(!$app.WaitForExit(5000)){throw "Failed to close"}
}
Assert-StudioStopped $next
if(!(Test-Path (Join-Path $env:SKIN_STUDIO_DATA 'window.txt'))){throw "Window settings missing"}
$app=Start-StudioTest
try{
 $next=Get-StudioServer $app.Id
 $page=Invoke-WebRequest -NoProxy -Uri "http://127.0.0.1:$($next.Port)/"
 if($page.Content -notmatch 'data-theme="emerald"'){throw "Theme lost"}
 Start-Sleep -Milliseconds 1300
}finally{
 if(!$app.HasExited){$app.Kill();$app.WaitForExit()}
}
Assert-StudioStopped $next
