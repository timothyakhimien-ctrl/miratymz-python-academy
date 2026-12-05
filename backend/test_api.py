import os
from fastapi.testclient import TestClient
from app.main import app


def run_tests():
    with TestClient(app) as client:
        r = client.get("/health")
        assert r.status_code == 200, r.text

        c = client.get("/api/courses").json()
        assert len(c["courses"]) == 4, c
        assert c["courses"][0]["is_available"] is True
        print("Courses:", len(c["courses"]), "First available:", c["courses"][0]["is_available"])

        l = client.get("/api/portal/curriculum?tracking_id=MTZ-TEST1").json()
        assert len(l["lessons"]) == 8, l
        print("Lessons seeded:", len(l["lessons"]))

        sub = client.post(
            "/api/portal/code/1/submit",
            json={
                "tracking_id": "MTZ-TEST1",
                "student_name": "Test Scholar",
                "code": "print(42)",
                "execution_output": "42\n",
                "execution_error": "",
            },
        ).json()
        assert sub["success"] is True, sub

        adm = client.put(
            "/api/admin/lessons/1",
            headers={"Authorization": "Bearer test-token"},
            json={"youtube_url": "https://youtu.be/dQw4w9WgXcQ"},
        ).json()
        assert adm["youtube_video_id"] == "dQw4w9WgXcQ", adm
        print("YouTube ID extracted:", adm["youtube_video_id"])

        # Clean up test YouTube URL & test submission
        client.put(
            "/api/admin/lessons/1",
            headers={"Authorization": "Bearer test-token"},
            json={"youtube_url": ""},
        )
        print("ALL FASTAPI BACKEND TESTS PASSED!")


if __name__ == "__main__":
    from app.database import engine
    run_tests()
    engine.dispose()
    if os.path.exists("miratymz_academy.db"):
        os.remove("miratymz_academy.db")
