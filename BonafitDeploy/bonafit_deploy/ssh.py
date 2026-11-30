from __future__ import annotations

import shlex
from pathlib import Path

import paramiko


def run_remote(
    *,
    host: str,
    port: int,
    user: str,
    password: str,
    private_key: Path,
    command: str,
) -> None:
    pkey = _load_private_key(private_key, password=password) if private_key.is_file() else None
    if pkey is None and not password:
        raise FileNotFoundError(f"SSH private key not found and no SSH password configured: {private_key}")
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    connect_kwargs: dict[str, object] = {
        "hostname": host,
        "port": port,
        "username": user,
        "allow_agent": False,
        "look_for_keys": False,
    }
    if pkey is not None:
        connect_kwargs["pkey"] = pkey
    if password:
        connect_kwargs["password"] = password
    client.connect(**connect_kwargs)
    try:
        wrapped = f"bash -lc {shlex.quote(command)}"
        print(f"$ {command}", flush=True)
        _stdin, stdout, stderr = client.exec_command(wrapped)
        for line in stdout:
            print(line, end="")
        err = stderr.read().decode()
        if err:
            print(err, end="")
        status = stdout.channel.recv_exit_status()
        if status != 0:
            raise RuntimeError(f"remote command failed with exit code {status}")
    finally:
        client.close()


def _load_private_key(path: Path, *, password: str) -> paramiko.PKey:
    if not path.is_file():
        raise FileNotFoundError(f"SSH private key not found: {path}")
    passphrase = password or None
    key_classes = [paramiko.Ed25519Key, paramiko.RSAKey, paramiko.ECDSAKey]
    # DSSKey was removed in newer Paramiko
    dss = getattr(paramiko, "DSSKey", None)
    if dss is not None:
        key_classes.append(dss)
    last_error: Exception | None = None
    for key_class in key_classes:
        try:
            return key_class.from_private_key_file(str(path), password=passphrase)
        except Exception as exc:
            last_error = exc
            continue
    if passphrase:
        return _load_private_key(path, password="")
    raise RuntimeError(f"could not load SSH private key {path}: {last_error}")
