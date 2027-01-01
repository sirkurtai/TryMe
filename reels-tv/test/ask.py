"""Asks the receiver what an iPhone asks first."""
import socket, sys
s = socket.create_connection(("127.0.0.1", 7000), 10); s.settimeout(10)
s.sendall(b"GET /info RTSP/1.0\r\nCSeq: 1\r\nUser-Agent: AirPlay/770.8.1\r\nX-Apple-ProtocolVersion: 1\r\n\r\n")
d = s.recv(8192); ok = b" 200 " in d.split(b"\r\n")[0] and b"bplist" in d
print("OK   receiver answers" if ok else f"FAIL receiver said {d[:200]}"); sys.exit(not ok)
