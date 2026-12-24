# Brightwater multiplayer server

    npm run build     (once, or after changing src/)
    npm run server

Then open the address it prints (for example `http://192.168.1.20:8080`) on each computer on the same network and
press Multiplayer. Allow Node through the Windows firewall when asked (private networks).

- Another port: `$env:PORT=9000; npm run server` in PowerShell (`PORT=9000 npm run server` on Mac or Linux).
- Long-term worlds are saved in `server/data/rooms/`. Delete a file there to end that world.
- `$env:BW_QUICK=1` (or `BW_QUICK=1`) makes every wait a few seconds long, for testing.

For playing over the internet, put it on a server with https (a reverse proxy such as Caddy or nginx in front of port
8080, passing WebSocket upgrades on `/ws`), and open the game from that https address.
