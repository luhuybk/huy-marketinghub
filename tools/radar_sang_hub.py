#!/usr/bin/env python3
# Lấy số quảng cáo từng chiến dịch từ bản lưu của trang "Radar Quảng Cáo Shopee"
# (index.html, biến DATA) rồi gửi sang Marketing Hub bằng push_hub.py.
#
#   python3 -I tools/radar_sang_hub.py <index.html> [--ngay 5] [--thu-muc tools/ads-push] [--chi-doi]
#
# Vì sao có file này: tác vụ báo cáo 8h45 chạy trên máy đám mây, máy đó bị chặn
# không vào được Hub, nên số phải đi đường vòng qua máy Mac.
# Gửi trùng ngày là an toàn: Hub ghi đè đúng dòng của ngày đó.
# Mã thoát như push_hub.py: 0 xong · 2 chờ chủ cho phép · 3 lỗi mạng · 1 lỗi khác.
import csv, json, os, subprocess, sys
from datetime import date, timedelta


def tham_so(ten, md):
    return sys.argv[sys.argv.index(ten) + 1] if ten in sys.argv else md


def main():
    if len(sys.argv) < 2 or sys.argv[1].startswith("--"):
        print("Cách dùng: radar_sang_hub.py <index.html> [--ngay 5]")
        return 1
    ngay = int(tham_so("--ngay", "5"))
    ra = tham_so("--thu-muc", os.path.join(os.path.dirname(os.path.abspath(__file__)), "ads-push"))
    with open(sys.argv[1], encoding="utf-8") as f:
        html = f.read()
    i = html.find("const DATA = ")
    if i < 0:
        print("LOI: trang Radar không có biến DATA — trang đã đổi cách làm, phải xem lại")
        return 1
    i += len("const DATA = ")
    D = json.loads(html[i:html.find("\n", i)].rstrip().rstrip(";"))
    dates, shops, camps = D["dates"], D["shops"], D["camps"]
    hist, meta = [], []
    for c in camps:
        sh = shops[c["s"]]
        meta.append([sh, c["id"], c["t"], c.get("ty", ""), c.get("st", ""), c.get("b", ""),
                     c.get("tg", 0), c.get("item") or "", c.get("start", ""), ""])
        for k, v in c["d"].items():
            if len(v) != 8:
                print("LOI: một dòng số có %d cột thay vì 8 — không gửi" % len(v))
                return 1
            hist.append([sh, dates[int(k)], c["id"]] + v)
    hist.sort(key=lambda r: (r[0], r[1], r[2]))
    if not hist:
        print("LOI: trang Radar không có dòng số nào")
        return 1
    cuoi = max(r[1] for r in hist)
    tre = (date.today() - date.fromisoformat(cuoi)).days - 1
    print("Radar có số tới %s (%d chiến dịch, %d dòng)%s" % (
        cuoi, len(camps), len(hist), " · TRỄ %d ngày" % tre if tre > 0 else ""))
    # máy tắt mấy hôm thì tự gửi bù từ ngày cuối của lần trước
    cu = os.path.join(ra, "history.csv")
    if os.path.exists(cu):
        with open(cu, encoding="utf-8-sig") as f:
            truoc = max((r["date"] for r in csv.DictReader(f)), default="")
        if truoc:
            ngay = max(ngay, (date.fromisoformat(cuoi) - date.fromisoformat(truoc)).days + 3)
    for ten, dau, ds in (("history.csv", "shop,date,campaign_id,cost,gmv,orders,conv,sold,impr,clicks,atc", hist),
                         ("campaigns.csv", "shop,campaign_id,title,type,state,budget,roas_target,item_id,start_time,last_seen", meta)):
        tam = os.path.join(ra, ten + ".moi")
        with open(tam, "w", newline="", encoding="utf-8") as f:
            w = csv.writer(f)
            w.writerow(dau.split(","))
            w.writerows(ds)
        if "--chi-doi" not in sys.argv:
            os.replace(tam, os.path.join(ra, ten))
    if "--chi-doi" in sys.argv:
        print("Chỉ đổi ra CSV (*.moi), chưa gửi")
        return 0
    return subprocess.run([sys.executable, "-I", "push_hub.py", "--days", str(ngay), "--label", "Bù số từ máy Mac"], cwd=ra).returncode


if __name__ == "__main__":
    sys.exit(main())
