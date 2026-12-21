<img src="akvarija-statistika/icons/stats-128.png" width="72" alt="">

# Akvārija statistika · 2.0 beta

Seko līdzi dienas darbiem, peļņai un rēķiniem, kamēr spēlē [Akvāriju](https://akvarijs.uzkapajam.lv/).

**[Lejupielādēt 2.0 beta ZIP](https://github.com/audzeejs/akvarija-statistika/raw/main/downloads/Akvarija-Statistika-v2.0-beta-2.zip)** · [Uzstādīšana](#uzstādīšana) · [Versiju vēsture](CHANGELOG.md) · [Privātums](PRIVACY.md) · [Drošība un pārbaudes](#drošība-un-pārbaudes)

| Statistika | Finanses | Rēķini |
| --- | --- | --- |
| ![Dienas statistika](docs/statistika.webp) | ![Finanšu žurnāls](docs/finanses.webp) | ![Rēķini](docs/rekini.webp) |

## Kā lasīt spēles joslu?

![Spēles joslas piemērs ar dienas darbu skaitu, peļņu, bilanci un rēķiniem](docs/josla.webp)

**Kāpēc pie zivs ir divi skaitļi?** Otrajā rindā redzi, cik esi paveicis, bet trešajā – cik par to nopelnīji. Piemērā noķertas **48 zivis** un par tām saņemtas **1200 monētas**.

Dienas bilance ir ienākumi mīnus izdevumi. Piemērā 3000 − 800 = **+2200**. Krājkonta izmaiņas redzamas atsevišķi. Pie ⚡ pirmā summa ir par elektrību, otrā – par apsaimniekošanu.

Joslas izmēru vari mainīt iestatījumos. Lai atjaunotu rēķinu summas, spēles telefonā atver **Rēķini**.

## Uzstādīšana

1. Lejupielādē ZIP ar pogu augšā. Atarhivē to mapē, kuru vēlāk nepārvietosi.
2. Nokopē sava pārlūka adresi un atver to adreses joslā.

   | Pārlūks | Adrese |
   | --- | --- |
   | Chrome | `chrome://extensions` |
   | Edge | `edge://extensions` |
   | Brave | `brave://extensions` |
   | Opera · saderība vēl jātestē | `opera:extensions` |

3. Ieslēdz **Developer mode**, nospied **Load unpacked** un izvēlies atarhivēto mapi `akvarija-statistika`.
4. Atver paplašinājumu, pieslēdzies ar spēlē izmantoto Twitch kontu un spēles cilnē nospied **F5**.

<details>
<summary>Skatīt uzstādīšanu attēlos</summary>

![Pirmais solis](docs/solis-1.webp)
![Otrais solis](docs/solis-2.webp)
![Trešais solis](docs/solis-3.webp)

</details>

## Ja jau lieto paplašinājumu

Aizstāj vecos failus esošajā mapē. Pārlūka paplašinājumu lapā pie Akvārija statistikas nospied pārlādēšanas pogu un spēlē nospied **F5**.

## Drošība un pārbaudes

**2.0 beta · pārbaudīta 21.12.2026.**

Pēc ziņojuma par Windows Defender brīdinājumu atkārtoti pārbaudījām publicēto ZIP arhīvu, tā pirmkodu un konkrēto failu `returned.js`, kas palīdz pabeigt Twitch pieslēgšanos.

| Pārbaudītais fails | VirusTotal | ESET Endpoint Antivirus |
| --- | --- | --- |
| `Akvarija-Statistika-v2.0-beta-2.zip` | [0/64 detekciju](https://www.virustotal.com/gui/file/c249fb14c94191c6f963a690bdfdfff0e93d5df23cc82209473f478db716e733) | 0 draudu |
| `returned.js` | [0/60 detekciju](https://www.virustotal.com/gui/file/1f71a58cf28fd332f6e11200f29db9978a7d76c7dd332cf7721b3b6c5242c204) | 0 draudu |

Abās VirusTotal pārbaudēs arī Microsoft antivīrusa dzinējs neuzrādīja detekciju. ZIP un pārbaudītā JavaScript faila SHA-256 kontrolsummas sakrīt ar publicētās versijas failiem. Atkārtotajā koda pārbaudē kaitnieciskas darbības netika atrastas. Paplašinājums novēro spēles datus statistikas vajadzībām un testa laikā nesūtīja spēles komandas.

Vienam testētājam Windows Defender uzrādīja brīdinājumu `Trojan:Script/Ulthar.A!ml`. Pārbaužu rezultāti liecina par iespējamu kļūdaini pozitīvu detekciju. Microsoft oficiāls atzinums vēl nav saņemts. Antivīrusu pārbaužu rezultāti attiecas uz konkrētajiem failiem pārbaudes brīdī un negarantē pilnīgu drošību.

**Ja antivīruss bloķē lejupielādi vai uzrāda draudu, pagaidām neveic instalēšanu.** Neatslēdz aizsardzību un nepievieno failu izņēmumiem. Ziņo par brīdinājumu projekta uzturētājam Discord serverī.

<details>
<summary>Failu SHA-256 kontrolsummas</summary>

ZIP arhīvs

```text
c249fb14c94191c6f963a690bdfdfff0e93d5df23cc82209473f478db716e733
```

`returned.js`

```text
1f71a58cf28fd332f6e11200f29db9978a7d76c7dd332cf7721b3b6c5242c204
```

</details>

Turpmāk jaunajām publiskajām versijām plānots atkārtot failu integritātes un antivīrusu pārbaudes un publicēt attiecīgās saites.

## Dati un atbalsts

Spēles statistika, finanšu žurnāls un rēķini sinhronizējas ar projekta serveri. Kopija paliek arī pārlūkā. Ar vienu Twitch kontu datus vari skatīt vairākās ierīcēs. Uzskaiti vienlaikus veic viena spēles cilne. Projekta administrators var redzēt katra konta dienas kopsummas, lai pārbaudītu sinhronizāciju.

Ja pamani kļūdu, raksti **audzeejs** «Uzkapājam» Discord serverī. Piemini pārlūku, paplašinājuma versiju un to, kas notika. Pirms pievieno ekrānuzņēmumu, aizsedz privāto informāciju.
