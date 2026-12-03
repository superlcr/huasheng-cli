# The hs installer for Windows. Usage:
#   irm https://raw.githubusercontent.com/superlcr/huasheng-cli/main/install.ps1 | iex
#
# Everything hs installs lives in ~/.hs (or $env:HS_HOME): the program is ~/.hs\bin\hs.exe, and
# that directory is added to the user PATH (HKCU, never the machine PATH; no administrator rights)
# and to the PATH of this PowerShell session. Other PATH entries are kept as they are, and the
# entry is never added twice. Installs before 0.7.0 used %LOCALAPPDATA%\Programs\hs: its PATH
# entry and hs.exe are removed here.
#
# Overrides (same names and meanings as install.sh):
#   HS_BASE_URL     where to download from, default the latest GitHub release
#   HS_HOME         hs's home directory (absolute path), default ~/.hs
#   HS_INSTALL_DIR  put hs.exe in this directory instead of $HS_HOME\bin (it is added to PATH instead)
# Everything below runs in its own scope (the script block invoked with &). `irm | iex` runs the
# text in the scope of the caller, so without it $ErrorActionPreference, $ProgressPreference, the
# variables and the functions would stay behind in the PowerShell window of the user, and the next
# command there would stop on its first non-terminating error.
& {
  $ErrorActionPreference = "Stop"
  # On Windows PowerShell 5.1 (the default engine, and what almost everyone piping
  # `irm | iex` is running), Invoke-WebRequest redraws its progress bar for every chunk
  # of data, which measures an order of magnitude slower than turning it off. A 37 MB
  # download would leave you staring at a frozen-looking bar for minutes. The official
  # rustup, deno and bun installers all disable it for the same reason.
  $ProgressPreference = "SilentlyContinue"

  $Repo    = if ($env:HS_REPO) { $env:HS_REPO } else { "superlcr/huasheng-cli" }
  $BaseUrl = if ($env:HS_BASE_URL) { $env:HS_BASE_URL } else { "https://github.com/$Repo/releases/latest/download" }
  $Root    = if ($env:HS_HOME) { $env:HS_HOME } else { Join-Path $env:USERPROFILE ".hs" }
  if (-not [System.IO.Path]::IsPathRooted($Root)) { throw "HS_HOME must be an absolute path." }
  $Dir     = if ($env:HS_INSTALL_DIR) { $env:HS_INSTALL_DIR } else { Join-Path $Root 'bin' }
  # Where installs before 0.7.0 put hs.exe
  $Legacy  = if ($env:LOCALAPPDATA) { Join-Path $env:LOCALAPPDATA "Programs\hs" } else { $null }

  if ([System.Environment]::Is64BitOperatingSystem -eq $false) {
    throw "hs is only available as a 64-bit build"
  }

  # There is no native ARM64 build of hs, but Windows 11 on ARM runs x64 programs through
  # its built-in emulation layer, so do not refuse the install, just say what is happening.
  # PROCESSOR_ARCHITECTURE reads as x86 inside a 32-bit host process; the real architecture
  # is in PROCESSOR_ARCHITEW6432, which only exists for a 32-bit process on a 64-bit system.
  $Arch = $env:PROCESSOR_ARCHITECTURE
  if ($Arch -eq "x86" -and $env:PROCESSOR_ARCHITEW6432) {
    $Arch = $env:PROCESSOR_ARCHITEW6432
  }
  if ($Arch -eq "ARM64") {
    Write-Host "ARM64 detected. Installing the x64 build, which runs under Windows x64 emulation."
  }

  # PATH entries are compared as whole entries: split on ';', ignoring case, surrounding quotes and a
  # trailing backslash, with %VARIABLES% expanded. A substring test would treat C:\hs2 as C:\hs.
  function Get-HsPathKey([string]$Entry) {
    [Environment]::ExpandEnvironmentVariables($Entry.Trim().Trim([char]34)).Replace('/', '\').TrimEnd('\').ToUpperInvariant()
  }
  # Computes the new PATH string; it changes nothing itself.
  function Get-HsUpdatedPath([string]$Existing, [string]$Add, [string[]]$Remove) {
    $AddKey = Get-HsPathKey $Add
    $RemoveKeys = @($Remove | Where-Object { $_ } | ForEach-Object { Get-HsPathKey $_ } | Where-Object { $_ -ne $AddKey })
    if ([string]::IsNullOrEmpty($Existing)) { return $Add }
    # Keep every other entry exactly as written, including unexpanded %VARIABLE% references.
    $Kept = @($Existing -split ';' | Where-Object { $RemoveKeys -notcontains (Get-HsPathKey $_) })
    if (-not ($Kept | Where-Object { (Get-HsPathKey $_) -eq $AddKey })) { $Kept = @($Kept | Where-Object { $_ -ne '' }) + @($Add) }
    return ($Kept -join ';')
  }
  # Tell Explorer and new terminals that the user environment changed. Best effort: new windows read PATH anyway.
  function Send-HsEnvironmentChange {
    if (-not ('HsInstaller.EnvironmentBroadcast' -as [type])) {
      Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
namespace HsInstaller {
  public static class EnvironmentBroadcast {
    [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    public static extern IntPtr SendMessageTimeout(IntPtr window, uint message,
      UIntPtr wParam, string lParam, uint flags, uint timeout, out UIntPtr result);
  }
}
'@
    }
    [UIntPtr]$Result = [UIntPtr]::Zero
    [void][HsInstaller.EnvironmentBroadcast]::SendMessageTimeout(
      [IntPtr]0xffff, 0x001a, [UIntPtr]::Zero, 'Environment', 2, 2000, [ref]$Result)
  }
  # Returns what changed in the stored user PATH: Added is $true when $Directory was not in it
  # before, Removed lists the $Remove entries that were dropped.
  function Install-HsUserPath([string]$Directory, [string[]]$Remove) {
    $Key = [Microsoft.Win32.Registry]::CurrentUser.CreateSubKey('Environment')
    $Changed = $false
    $Added = $false
    $Removed = @()
    try {
      # Read without expanding, so %USERPROFILE%-style entries are written back unchanged.
      $Existing = [string]$Key.GetValue('Path', '', [Microsoft.Win32.RegistryValueOptions]::DoNotExpandEnvironmentNames)
      $Kind = if ($Key.GetValueNames() -contains 'Path') { $Key.GetValueKind('Path') } else { [Microsoft.Win32.RegistryValueKind]::ExpandString }
      if ($Kind -notin @([Microsoft.Win32.RegistryValueKind]::String, [Microsoft.Win32.RegistryValueKind]::ExpandString)) {
        throw 'Your user PATH has an unsupported registry type, so it was left unchanged.'
      }
      $Next = Get-HsUpdatedPath $Existing $Directory $Remove
      if ($Next -cne $Existing) {
        $Key.SetValue('Path', $Next, $Kind); $Changed = $true
        $DirKey = Get-HsPathKey $Directory
        $Before = @($Existing -split ';' | Where-Object { $_ -ne '' })
        $Added = -not ($Before | Where-Object { (Get-HsPathKey $_) -eq $DirKey })
        $RemoveKeys = @($Remove | Where-Object { $_ } | ForEach-Object { Get-HsPathKey $_ } | Where-Object { $_ -ne $DirKey })
        $Removed = @($Before | Where-Object { $RemoveKeys -contains (Get-HsPathKey $_) })
      }
    } finally { $Key.Dispose() }
    # This PowerShell can run hs right away, without opening a new window.
    $env:Path = Get-HsUpdatedPath $env:Path $Directory $Remove
    if ($Changed) {
      try { Send-HsEnvironmentChange }
      catch { Write-Verbose "Could not notify other windows of the PATH change: $_" }
    }
    return [pscustomobject]@{ Added = $Added; Removed = $Removed }
  }

  $Asset = "hs-windows-x64.zip"
  # Scratch space is hs's own (~/.hs\tmp), not the system temp directory, and is removed at the end.
  $Tmp = Join-Path (Join-Path $Root 'tmp') ("install." + [System.Guid]::NewGuid().ToString('N'))
  New-Item -ItemType Directory -Path $Tmp -Force | Out-Null

  try {
    Write-Host "Downloading $Asset ..."
    Invoke-WebRequest -Uri "$BaseUrl/$Asset"     -OutFile "$Tmp\$Asset"      -UseBasicParsing
    Invoke-WebRequest -Uri "$BaseUrl/SHA256SUMS" -OutFile "$Tmp\SHA256SUMS"  -UseBasicParsing
    Write-Host "Downloaded. Verifying ..."

    # A failed checksum must stop the install: same rule as install.sh
    $actual   = (Get-FileHash "$Tmp\$Asset" -Algorithm SHA256).Hash.ToLower()
    $line     = Select-String -Path "$Tmp\SHA256SUMS" -Pattern "\s$([regex]::Escape($Asset))$"
    if (-not $line) { throw "$Asset is not listed in SHA256SUMS" }
    $expected = ($line.Line -split '\s+')[0].ToLower()
    if ($actual -ne $expected) {
      throw "Checksum mismatch: what was downloaded is not what was published.`n  expected $expected`n  actual   $actual`nUsually the download was incomplete, or this is not the official source.`nStopping. Nothing has been installed."
    }

    New-Item -ItemType Directory -Path $Dir -Force | Out-Null
    # A running hs.exe (an AI client keeps one open as its MCP server) cannot be overwritten,
    # but Windows does allow renaming it. Move the old file aside, extract, then clean up;
    # if the old file is still in use the cleanup is skipped and the next install removes it.
    # The name is unique per install: a client that never restarted may still hold the previous
    # .old file open, and renaming onto a locked file would fail.
    $Exe = Join-Path $Dir "hs.exe"
    $Old = $null
    if (Test-Path $Exe) {
      $Old = Join-Path $Dir ("hs.exe.old." + [System.DateTime]::UtcNow.ToString("yyyyMMddHHmmss"))
      Move-Item -Path $Exe -Destination $Old -Force
    }
    try {
      Expand-Archive -Path "$Tmp\$Asset" -DestinationPath $Dir -Force
    } catch {
      # Extraction failed after the old binary was moved aside: put it back, then report.
      # A failed upgrade must leave the previous working version in place, never nothing.
      if ($Old -and (Test-Path $Old) -and -not (Test-Path $Exe)) { Move-Item -Path $Old -Destination $Exe -Force }
      throw
    }
    Get-ChildItem -Path $Dir -Filter "hs.exe.old*" -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue
    Write-Host "Installed: $Exe"
    & $Exe --version
    Write-Host "If an AI client (Claude, Codex) runs hs as an MCP server, restart it to load this version."

    # Move off the pre-0.7.0 location: its PATH entry goes, and so does its hs.exe. A copy that an
    # MCP client still runs cannot be deleted, but it can be renamed; the .old file goes next time.
    $LegacyRemoved = $false
    $RemoveFromPath = @()
    if ($Legacy -and (Get-HsPathKey $Legacy) -ne (Get-HsPathKey $Dir)) {
      $RemoveFromPath = @($Legacy)
      $LegacyExe = Join-Path $Legacy "hs.exe"
      if (Test-Path $LegacyExe) {
        try { Remove-Item -LiteralPath $LegacyExe -Force -ErrorAction Stop }
        catch { Move-Item -LiteralPath $LegacyExe -Destination ($LegacyExe + ".old." + [System.DateTime]::UtcNow.ToString("yyyyMMddHHmmss")) -Force }
        $LegacyRemoved = $true
      }
      if (Test-Path $Legacy) {
        Get-ChildItem -Path $Legacy -Filter "hs.exe.old*" -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue
        if (-not (Get-ChildItem -LiteralPath $Legacy -Force -ErrorAction SilentlyContinue)) { Remove-Item -LiteralPath $Legacy -Force -ErrorAction SilentlyContinue }
      }
    }

    # Only the user-level PATH is touched, never the machine-level one, so no administrator rights are needed.
    # PowerShell 5.1 compiles the change-notification helper through temporary files: keep them in ~/.hs too.
    $PreviousTemp = $env:TEMP; $PreviousTmp = $env:TMP
    try {
      $env:TEMP = $Tmp; $env:TMP = $Tmp
      $PathChange = Install-HsUserPath $Dir $RemoveFromPath
    } finally { $env:TEMP = $PreviousTemp; $env:TMP = $PreviousTmp }
    # Report only what actually changed: a rerun may just drop the old entry, or change nothing.
    if ($PathChange.Added) {
      Write-Host ""
      Write-Host "Added $Dir to your user PATH. hs works in this window now; other open terminals may need to be reopened."
    }
    if ($PathChange.Removed.Count -gt 0) {
      if (-not $PathChange.Added) { Write-Host "" }
      foreach ($Entry in $PathChange.Removed) { Write-Host "Removed the old entry $Entry from your user PATH." }
    }
    if ($LegacyRemoved) {
      Write-Host ""
      Write-Host "Removed the previous install in $Legacy. If an AI client was set up with that path, change it to $Exe."
    }
    Write-Host ""
    # Someone upgrading is usually already signed in - telling them to sign in again is noise.
    $Creds = if ($env:HS_CREDENTIALS_FILE) { $env:HS_CREDENTIALS_FILE } else { Join-Path $Root "credentials.json" }
    if (Test-Path $Creds) { Write-Host "Next:  hs --help    (you are still signed in)" }
    else                  { Write-Host "Next:  hs auth login" }
  }
  finally {
    Remove-Item -Recurse -Force $Tmp -ErrorAction SilentlyContinue
  }
}
