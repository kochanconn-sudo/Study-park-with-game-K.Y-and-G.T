#!/usr/bin/env python3
"""
NEON ARCADE 20 - Realtime Multiplayer & Static Web Server
Powered by Tornado (HTTP + WebSocket on a single port).
"""

import json
import os
import random
import string
import time
import tornado.ioloop
import tornado.web
import tornado.websocket

PORT = int(os.environ.get("PORT", 8080))
PUBLIC_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "public")

PLAYER_COLORS = [
    "#00f5d4",  # Neon Cyan
    "#ff2a85",  # Neon Pink
    "#fee440",  # Cyber Yellow
    "#9b5de5",  # Electric Purple
    "#00bbf9",  # Sky Neon
    "#ff6b35",  # Plasma Orange
    "#38b000",  # Matrix Green
    "#f15bb5",  # Magenta
]

rooms = {}  # room_id -> Room dict
clients = {}  # ws -> client_id


def gen_room_code(length=4):
    chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    while True:
        code = "".join(random.choice(chars) for _ in range(length))
        if code not in rooms:
            return code


def gen_player_id():
    return "p_" + "".join(random.choices(string.ascii_lowercase + string.digits, k=8))


def serialize_room(room):
    return {
        "roomId": room["roomId"],
        "gameId": room["gameId"],
        "isPublic": room["isPublic"],
        "state": room["state"],
        "seed": room["seed"],
        "hostId": room["hostId"],
        "players": [
            {
                "id": p["id"],
                "name": p["name"],
                "color": p["color"],
                "isHost": p["id"] == room["hostId"],
                "score": p["score"],
                "alive": p["alive"],
                "finished": p["finished"],
                "extra": p["extra"],
            }
            for p in room["players"].values()
        ],
    }


def broadcast_room(room, message, exclude_id=None):
    payload = json.dumps(message, ensure_ascii=False)
    for pid, p in list(room["players"].items()):
        if exclude_id and pid == exclude_id:
            continue
        ws = p.get("ws")
        if ws:
            try:
                ws.write_message(payload)
            except Exception:
                pass


class ArcadeWebSocket(tornado.websocket.WebSocketHandler):
    def check_origin(self, origin):
        return True

    def open(self):
        self.player_id = gen_player_id()
        self.room_id = None
        clients[self] = self.player_id
        self.write_message(
            json.dumps(
                {
                    "type": "welcome",
                    "playerId": self.player_id,
                    "onlineCount": len(clients),
                }
            )
        )

    def on_close(self):
        clients.pop(self, None)
        self._leave_current_room()

    def _leave_current_room(self):
        if not self.room_id or self.room_id not in rooms:
            self.room_id = None
            return
        room = rooms[self.room_id]
        removed = room["players"].pop(self.player_id, None)
        old_room_id = self.room_id
        self.room_id = None

        if not room["players"]:
            rooms.pop(old_room_id, None)
            return

        if room["hostId"] == self.player_id:
            next_host_id = next(iter(room["players"].keys()))
            room["hostId"] = next_host_id

        broadcast_room(
            room,
            {
                "type": "room_updated",
                "room": serialize_room(room),
                "leftPlayerId": self.player_id,
                "leftPlayerName": removed["name"] if removed else "",
            },
        )

    def _create_or_join(self, room, name):
        used_colors = {p["color"] for p in room["players"].values()}
        color = next((c for c in PLAYER_COLORS if c not in used_colors), random.choice(PLAYER_COLORS))
        room["players"][self.player_id] = {
            "id": self.player_id,
            "name": (name or "PLAYER")[:16],
            "color": color,
            "ws": self,
            "score": 0,
            "alive": True,
            "finished": False,
            "extra": {},
        }
        self.room_id = room["roomId"]

    def on_message(self, raw):
        try:
            msg = json.loads(raw)
        except Exception:
            return

        mtype = msg.get("type")

        if mtype == "ping":
            self.write_message(json.dumps({"type": "pong", "t": msg.get("t"), "onlineCount": len(clients)}))
            return

        if mtype == "list_rooms":
            public_list = [
                serialize_room(r)
                for r in rooms.values()
                if r["isPublic"] and r["state"] == "lobby" and len(r["players"]) < 8
            ]
            self.write_message(json.dumps({"type": "rooms_list", "rooms": public_list[:20]}))
            return

        if mtype == "create_room":
            self._leave_current_room()
            code = gen_room_code()
            game_id = msg.get("gameId") or "g01_2048"
            is_public = bool(msg.get("isPublic", True))
            room = {
                "roomId": code,
                "gameId": game_id,
                "isPublic": is_public,
                "state": "lobby",
                "seed": random.randint(1, 2**31 - 1),
                "hostId": self.player_id,
                "createdAt": time.time(),
                "players": {},
            }
            rooms[code] = room
            self._create_or_join(room, msg.get("name"))
            self.write_message(
                json.dumps({"type": "room_joined", "room": serialize_room(room), "playerId": self.player_id})
            )
            return

        if mtype == "join_room":
            code = str(msg.get("roomId", "")).strip().upper()
            room = rooms.get(code)
            if not room:
                self.write_message(json.dumps({"type": "error", "message": f"Room '{code}' not found"}))
                return
            if len(room["players"]) >= 8:
                self.write_message(json.dumps({"type": "error", "message": "Room is full (max 8 players)"}))
                return
            self._leave_current_room()
            self._create_or_join(room, msg.get("name"))
            self.write_message(
                json.dumps({"type": "room_joined", "room": serialize_room(room), "playerId": self.player_id})
            )
            broadcast_room(
                room,
                {
                    "type": "room_updated",
                    "room": serialize_room(room),
                    "joinedPlayerName": room["players"][self.player_id]["name"],
                },
                exclude_id=self.player_id,
            )
            return

        if mtype == "quick_match":
            target_game = msg.get("gameId")
            candidate = None
            for r in rooms.values():
                if r["isPublic"] and r["state"] == "lobby" and len(r["players"]) < 8:
                    if not target_game or r["gameId"] == target_game:
                        candidate = r
                        break
            if candidate:
                self._leave_current_room()
                self._create_or_join(candidate, msg.get("name"))
                self.write_message(
                    json.dumps(
                        {"type": "room_joined", "room": serialize_room(candidate), "playerId": self.player_id}
                    )
                )
                broadcast_room(
                    candidate,
                    {
                        "type": "room_updated",
                        "room": serialize_room(candidate),
                        "joinedPlayerName": candidate["players"][self.player_id]["name"],
                    },
                    exclude_id=self.player_id,
                )
            else:
                self._leave_current_room()
                code = gen_room_code()
                room = {
                    "roomId": code,
                    "gameId": target_game or "g01_2048",
                    "isPublic": True,
                    "state": "lobby",
                    "seed": random.randint(1, 2**31 - 1),
                    "hostId": self.player_id,
                    "createdAt": time.time(),
                    "players": {},
                }
                rooms[code] = room
                self._create_or_join(room, msg.get("name"))
                self.write_message(
                    json.dumps({"type": "room_joined", "room": serialize_room(room), "playerId": self.player_id})
                )
            return

        if mtype == "leave_room":
            self._leave_current_room()
            self.write_message(json.dumps({"type": "left_room"}))
            return

        # Below require active room
        if not self.room_id or self.room_id not in rooms:
            return
        room = rooms[self.room_id]
        player = room["players"].get(self.player_id)
        if not player:
            return

        if mtype == "change_game":
            if room["hostId"] == self.player_id:
                room["gameId"] = msg.get("gameId", room["gameId"])
                room["state"] = "lobby"
                broadcast_room(room, {"type": "room_updated", "room": serialize_room(room)})
            return

        if mtype == "return_lobby":
            if room["hostId"] == self.player_id:
                room["state"] = "lobby"
                for p in room["players"].values():
                    p["score"] = 0
                    p["alive"] = True
                    p["finished"] = False
                    p["extra"] = {}
                broadcast_room(room, {"type": "room_updated", "room": serialize_room(room)})
            return

        if mtype == "start_game":
            if room["hostId"] != self.player_id:
                return
            if msg.get("gameId"):
                room["gameId"] = msg["gameId"]
            room["seed"] = random.randint(1, 2**31 - 1)
            room["state"] = "playing"
            for p in room["players"].values():
                p["score"] = 0
                p["alive"] = True
                p["finished"] = False
                p["extra"] = {}
            broadcast_room(
                room,
                {
                    "type": "game_start",
                    "room": serialize_room(room),
                    "seed": room["seed"],
                    "config": msg.get("config", {}),
                    "serverTime": int(time.time() * 1000),
                },
            )
            return

        if mtype == "score_update":
            player["score"] = msg.get("score", player["score"])
            if "alive" in msg:
                player["alive"] = bool(msg["alive"])
            if "finished" in msg:
                player["finished"] = bool(msg["finished"])
            if "extra" in msg and isinstance(msg["extra"], dict):
                player["extra"] = msg["extra"]
            broadcast_room(
                room,
                {
                    "type": "peer_score",
                    "playerId": self.player_id,
                    "name": player["name"],
                    "color": player["color"],
                    "score": player["score"],
                    "alive": player["alive"],
                    "finished": player["finished"],
                    "extra": player["extra"],
                },
                exclude_id=self.player_id,
            )
            return

        if mtype == "attack":
            target_id = msg.get("targetId")
            payload = {
                "type": "attack_received",
                "fromId": self.player_id,
                "fromName": player["name"],
                "power": msg.get("power", 1),
                "kind": msg.get("kind", "garbage"),
                "data": msg.get("data", {}),
            }
            if target_id and target_id in room["players"]:
                ws = room["players"][target_id].get("ws")
                if ws:
                    ws.write_message(json.dumps(payload, ensure_ascii=False))
            else:
                broadcast_room(room, payload, exclude_id=self.player_id)
            return

        if mtype == "game_event":
            include_self = bool(msg.get("echo", False))
            broadcast_room(
                room,
                {
                    "type": "game_event",
                    "fromId": self.player_id,
                    "fromName": player["name"],
                    "event": msg.get("event"),
                    "payload": msg.get("payload", {}),
                },
                exclude_id=None if include_self else self.player_id,
            )
            return

        if mtype == "emote":
            broadcast_room(
                room,
                {
                    "type": "emote",
                    "fromId": self.player_id,
                    "fromName": player["name"],
                    "color": player["color"],
                    "emoji": str(msg.get("emoji", "🔥"))[:8],
                    "text": str(msg.get("text", ""))[:40],
                },
            )
            return


class HealthHandler(tornado.web.RequestHandler):
    def get(self):
        self.set_header("Content-Type", "application/json")
        self.write(
            json.dumps(
                {
                    "status": "ok",
                    "rooms": len(rooms),
                    "online": len(clients),
                }
            )
        )


def make_app():
    return tornado.web.Application(
        [
            (r"/ws", ArcadeWebSocket),
            (r"/api/health", HealthHandler),
            (
                r"/(.*)",
                tornado.web.StaticFileHandler,
                {"path": PUBLIC_DIR, "default_filename": "index.html"},
            ),
        ],
        compress_response=True,
    )


if __name__ == "__main__":
    app = make_app()
    app.listen(PORT, address="0.0.0.0")
    print(f"====================================================")
    print(f"  NEON ARCADE 20 - Multiplayer Server Running!")
    print(f"  Local URL : http://localhost:{PORT}")
    print(f"====================================================")
    tornado.ioloop.IOLoop.current().start()
