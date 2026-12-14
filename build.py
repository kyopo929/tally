import pathlib, datetime
s=pathlib.Path('src/shell.html').read_text()
for k,f in [('/*CSS*/','src/app.css'),('/*PARSER*/','src/parser.js'),('/*KOREAN*/','src/korean.js'),('/*KOPACKS*/','src/korean-packs.js'),('/*SPEND*/','src/spend.js'),('/*SALARY*/','src/salary.js'),('/*INVEST*/','src/invest.js'),('/*WISH*/','src/wish.js'),('/*SHIFTS*/','src/shifts.js'),('/*VACATION*/','src/vacation.js'),('/*APP*/','src/app.js')]:
    s=s.replace(k,pathlib.Path(f).read_text())
s=s.replace('/*BUILT*/', datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'))
pathlib.Path('index.html').write_text(s)
print(len(s))
# The Windows app's Wishlist scanner, also served at /scan.js so it can use the newest one without a reinstall
pathlib.Path('scan.js').write_text(pathlib.Path('desktop-app/src-tauri/src/scan.js').read_text())
