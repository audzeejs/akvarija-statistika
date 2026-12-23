<img src="akvarija-statistika/icons/stats-128.png" width="72" alt="">

# Akvārija statistika · 2.0.2 beta

Seko līdzi dienas darbiem, peļņai un rēķiniem, kamēr spēlē [Akvāriju](https://akvarijs.uzkapajam.lv/).

**[Lejupielādēt 2.0.2 beta ZIP](https://github.com/audzeejs/akvarija-statistika/raw/main/downloads/Akvarija-Statistika-v2.0.2-beta.zip)** · [Uzstādīšana](#uzstādīšana) · [Versiju vēsture](CHANGELOG.md) · [Privātums](PRIVACY.md) · [Drošība un pārbaudes](#drošība-un-pārbaudes)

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

**✅ 2.0.2 beta · VirusTotal pārbaude veiksmīga (23.12.2026.).**

| Pārbaudītais fails | VirusTotal |
| --- | --- |
| `Akvarija-Statistika-v2.0.2-beta.zip` | [0/65 detekciju](https://www.virustotal.com/gui/file/e69f2e0e6fbd919edc3beedbee94eb2b8d4c8424e9cf8a9900be8fb089964e28) |

Neviens no 65 antivīrusu dzinējiem, kas pārbaudīja ZIP arhīvu, neuzrādīja apdraudējumu, tostarp Microsoft, ESET, Bitdefender un Malwarebytes. Arī izstrādātāja datorā Microsoft Defender vairs neuzrāda brīdinājumu, un paplašinājuma funkcijas darbojas.

Pārbaudītā ZIP faila kontrolsumma sakrīt ar GitHub publicētā faila kontrolsummu. Antivīrusu pārbaude nav absolūta drošības garantija; Microsoft atsevišķais oficiālais atzinums vēl tiek gaidīts.

<details>
<summary>ZIP faila SHA-256 kontrolsumma</summary>

```text
e69f2e0e6fbd919edc3beedbee94eb2b8d4c8424e9cf8a9900be8fb089964e28
```

</details>

## Dati un atbalsts

Spēles statistika, finanšu žurnāls un rēķini sinhronizējas ar projekta serveri. Kopija paliek arī pārlūkā. Ar vienu Twitch kontu datus vari skatīt vairākās ierīcēs. Uzskaiti vienlaikus veic viena spēles cilne. Projekta administrators var redzēt katra konta dienas kopsummas, lai pārbaudītu sinhronizāciju.

Ja pamani kļūdu, raksti **audzeejs** «Uzkapājam» Discord serverī. Piemini pārlūku, paplašinājuma versiju un to, kas notika. Pirms pievieno ekrānuzņēmumu, aizsedz privāto informāciju.
