#Requires -Version 5.1
<#
.SYNOPSIS
    Creates a local CA and a TLS server certificate for Valetudo's optional HTTPS webserver.

.DESCRIPTION
    The CA is reused if it already exists in the output directory, so the robot certificate can be
    re-issued without reinstalling the CA on every phone.
    The CA is name-constrained to the IPs/hostnames given on its creation. Changing them requires a new CA.

    Output:
      ca.key / ca.pem   local CA (keep ca.key private)
      ca.crt            CA in DER format, for installing on iOS/Android
      cert.pem/key.pem  robot certificate, copy to /data/valetudo_https/ on the robot

.EXAMPLE
    ./util/generate_https_cert.ps1 -IpAddress 192.168.1.50 -Hostname robot.lan -OutputDirectory ./local/https
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string[]]$IpAddress,

    [string[]]$Hostname = @(),

    [string]$OutputDirectory = (Join-Path $PSScriptRoot '..\local\https'),

    [string]$OpenSslPath
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

if (-not $OpenSslPath) {
    $command = Get-Command openssl -ErrorAction SilentlyContinue
    if ($command) {
        $OpenSslPath = $command.Source
    } else {
        $OpenSslPath = Join-Path $env:ProgramFiles 'Git\mingw64\bin\openssl.exe'
    }
}

if (-not (Test-Path $OpenSslPath)) {
    throw "openssl not found. Pass -OpenSslPath."
}

function Invoke-OpenSsl {
    param([string[]]$Arguments)

    & $OpenSslPath @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "openssl $($Arguments[0]) failed with exit code $LASTEXITCODE"
    }
}

New-Item -ItemType Directory -Force -Path $OutputDirectory | Out-Null
$OutputDirectory = (Resolve-Path $OutputDirectory).Path

$caKey = Join-Path $OutputDirectory 'ca.key'
$caPem = Join-Path $OutputDirectory 'ca.pem'
$caCrt = Join-Path $OutputDirectory 'ca.crt'
$key = Join-Path $OutputDirectory 'key.pem'
$csr = Join-Path $OutputDirectory 'cert.csr'
$cert = Join-Path $OutputDirectory 'cert.pem'
$caConf = Join-Path $OutputDirectory 'ca.cnf'
$certConf = Join-Path $OutputDirectory 'cert.cnf'

# Not a valid hostname on purpose: a hostname-like CN would be checked against the CA's DNS name constraints
$commonName = 'Valetudo Robot'

# Without a DNS constraint the CA could vouch for any domain, and Windows rejects a DNS constraint
# when the certificate carries no DNS name at all. A reserved .invalid name satisfies both.
if ($Hostname.Count -eq 0) {
    $Hostname = @('valetudo.invalid')
}

if (-not ((Test-Path $caKey) -and (Test-Path $caPem))) {
    # Name constraints keep the CA installed on phones from being able to vouch for any other site.
    $permitted = @($IpAddress | ForEach-Object { "permitted;IP:$_/255.255.255.255" })
    $permitted += @($Hostname | ForEach-Object { "permitted;DNS:$_" })

    Set-Content -Path $caConf -Encoding Ascii -Value @(
        '[req]'
        'distinguished_name = dn'
        'prompt = no'
        'x509_extensions = v3_ca'
        '[dn]'
        'CN = Valetudo Local CA'
        '[v3_ca]'
        'basicConstraints = critical, CA:TRUE'
        'keyUsage = critical, keyCertSign, cRLSign'
        'subjectKeyIdentifier = hash'
        "nameConstraints = critical, $($permitted -join ', ')"
    )

    Invoke-OpenSsl @('ecparam', '-name', 'prime256v1', '-genkey', '-noout', '-out', $caKey)
    Invoke-OpenSsl @('req', '-new', '-x509', '-key', $caKey, '-out', $caPem, '-days', '3650', '-config', $caConf)
    Invoke-OpenSsl @('x509', '-in', $caPem, '-outform', 'DER', '-out', $caCrt)

    Write-Output "Created new CA: $caPem"
} else {
    Write-Output "Reusing existing CA: $caPem"
}

$altNames = @()
for ($i = 0; $i -lt $IpAddress.Count; $i++) {
    $altNames += "IP.$($i + 1) = $($IpAddress[$i])"
}
for ($i = 0; $i -lt $Hostname.Count; $i++) {
    $altNames += "DNS.$($i + 1) = $($Hostname[$i])"
}

Set-Content -Path $certConf -Encoding Ascii -Value (@(
    '[req]'
    'distinguished_name = dn'
    'prompt = no'
    '[dn]'
    "CN = $commonName"
    '[v3_server]'
    'basicConstraints = critical, CA:FALSE'
    'keyUsage = critical, digitalSignature'
    'extendedKeyUsage = serverAuth'
    'subjectKeyIdentifier = hash'
    'authorityKeyIdentifier = keyid'
    'subjectAltName = @alt_names'
    '[alt_names]'
) + $altNames)

Invoke-OpenSsl @('ecparam', '-name', 'prime256v1', '-genkey', '-noout', '-out', $key)
Invoke-OpenSsl @('req', '-new', '-key', $key, '-out', $csr, '-config', $certConf)
# iOS rejects server certificates valid for more than 825 days
Invoke-OpenSsl @('x509', '-req', '-in', $csr, '-CA', $caPem, '-CAkey', $caKey, '-CAcreateserial', '-out', $cert, '-days', '825', '-extfile', $certConf, '-extensions', 'v3_server')

Remove-Item $csr, $caConf, $certConf -ErrorAction SilentlyContinue

Write-Output "Created robot certificate: $cert"
Write-Output "Copy cert.pem and key.pem to the robot (path set in webserver.https of the Valetudo config) and install ca.crt on your devices."
