"""The sample data, and the large data set for checking speed.

It is generated from a fixed seed, with dates counted back or forward from today. Every deal's history is
consistent: its entries lead to the stage it is in, and winning it is what made its main contact a customer.

Run it to reset the database: python -m app.crm.sample_data [--large]
"""

import sys
from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta
from random import Random

from sqlalchemy import Connection, delete, insert, inspect

from app import clock, db
from app.crm.stages import USUAL_PROBABILITY, customer_entry, is_open, stage_change_entry
from app.crm.tables import OPEN_STAGES, STAGES, activities, contacts, deals, organizations

SEED = 20260101

ORGANIZATIONS = {
    "Logistics": [
        "Northwind Logistics",
        "Osterly Freight",
        "Tarrow Bay Shipping",
        "Kestrel Lane Couriers",
        "Millbrace Storage",
    ],
    "Food and drink": [
        "Harrowgate Foods",
        "Dunmere Dairy",
        "Saltmarsh Row Bakery",
        "Copperfinch Coffee",
        "Orlen Hill Orchards",
    ],
    "Healthcare": [
        "Juniper Lane Clinics",
        "Pellworth Dental Group",
        "Ashgrove Vale Care",
        "Thistledown Physio",
        "Corvane Diagnostics",
    ],
    "Manufacturing": [
        "Stonebeck Engineering",
        "Verrin Packaging",
        "Fenwick Tile Works",
        "Halloway Instruments",
        "Brindlecroft Furniture",
    ],
    "Professional services": [
        "Marlowe Hart Legal",
        "Tamsin & Reed Architects",
        "Quorn Abbey Accounting",
        "Lindenmoor Surveyors",
        "Pikestaff Recruitment",
    ],
    "Property": [
        "Ardent Row Properties",
        "Cobblewick Lettings",
        "Havenmoor Estates",
        "Greyfriar Gate Homes",
        "Tollbridge Facilities",
    ],
    "Education": [
        "Wexcombe Schools Trust",
        "Quillfeather Books",
        "Bellhurst Training",
        "Oakmantle Tutors",
        "Farrowdale College",
    ],
    "Hospitality": [
        "Brackenfield Hotels",
        "Larkspur Table Group",
        "Windlestone Inns",
        "Marram Coast Holidays",
        "Candlewick Events",
    ],
}
# Joined together, these make the extra names in the large data set
NAME_STARTS = [
    "Ash",
    "Brack",
    "Cald",
    "Dun",
    "Elder",
    "Fen",
    "Garrow",
    "Hollin",
    "Ivers",
    "Kestr",
    "Lang",
    "Marl",
    "Nether",
    "Orms",
    "Pell",
    "Quarn",
    "Raven",
    "Stan",
    "Thorn",
    "Wend",
]
NAME_ENDS = ["beck", "combe", "croft", "dale", "ley", "mere", "moor", "stead", "wick", "worth"]
LINES_OF_BUSINESS = {
    "Logistics": ["Freight", "Haulage"],
    "Food and drink": ["Foods", "Provisions"],
    "Healthcare": ["Clinics", "Care"],
    "Manufacturing": ["Components", "Fabrication"],
    "Professional services": ["Consulting", "Partners"],
    "Property": ["Estates", "Lettings"],
    "Education": ["Learning", "Tutors"],
    "Hospitality": ["Hotels", "Catering"],
}

FIRST_NAMES = [
    "Dana",
    "Priya",
    "Tom",
    "Hanna",
    "Nadia",
    "Grace",
    "Ben",
    "Luis",
    "Ingrid",
    "Elena",
    "Yusuf",
    "Marcus",
    "Callum",
    "Owen",
    "Sofia",
    "Amara",
    "Daniel",
    "Jonah",
    "Mei",
    "Arjun",
    "Clara",
    "Felix",
    "Rosa",
    "Idris",
    "Naomi",
    "Viktor",
    "Leila",
    "Hugo",
    "Tessa",
    "Kofi",
    "Anya",
    "Rafael",
    "Maeve",
    "Samir",
    "Judith",
    "Pavel",
    "Imani",
    "Stefan",
    "Carmen",
    "Noel",
    "Bridget",
    "Omar",
    "Freya",
    "Mateo",
    "Alice",
    "Desmond",
    "Lena",
    "Tariq",
    "Paula",
    "Edwin",
    "Sunita",
    "Gareth",
    "Helena",
    "Kwame",
    "Ines",
    "Rowan",
    "Miriam",
    "Joel",
    "Petra",
    "Adil",
]
LAST_NAMES = [
    "Reyes",
    "Nair",
    "Achterberg",
    "Voss",
    "Rahman",
    "Oduya",
    "Sorrell",
    "Ferrante",
    "Solheim",
    "Petrova",
    "Demir",
    "Bell",
    "Marsh",
    "Pryce",
    "Lindqvist",
    "Cole",
    "Okafor",
    "Reed",
    "Tanaka",
    "Mehta",
    "Whitlock",
    "Brandt",
    "Delgado",
    "Hassan",
    "Fairley",
    "Novak",
    "Karimi",
    "Laurent",
    "Goodwin",
    "Mensah",
    "Volkov",
    "Santos",
    "Gallagher",
    "Aziz",
    "Pemberton",
    "Horvat",
    "Njoroge",
    "Keller",
    "Ibarra",
    "Ashworth",
    "Doyle",
    "Farouk",
    "Larsen",
    "Vega",
    "Thornton",
    "Blake",
    "Hoffmann",
    "Siddiqui",
    "Moreau",
    "Garland",
    "Iyer",
    "Vaughan",
    "Castell",
    "Boateng",
    "Duarte",
    "Finch",
    "Adler",
    "Quist",
    "Zeman",
    "Malik",
]
JOB_TITLES = [
    "Operations Director",
    "Head of Finance",
    "Office Manager",
    "Managing Director",
    "IT Manager",
    "Head of Operations",
    "Finance Manager",
    "Procurement Lead",
    "Customer Service Manager",
    "Chief Operating Officer",
    "Project Manager",
]

# In the order an organization buys them: what the deal is for, and its lowest and highest value
PRODUCTS = [
    ("annual plan", 24_000, 118_000),
    ("onboarding", 6_000, 22_000),
    ("extra seats", 8_000, 46_000),
    ("training package", 5_000, 16_000),
    ("renewal", 28_000, 120_000),
    ("reporting add-on", 7_000, 30_000),
]

# What gets written down about a deal while it is at each stage
STAGE_ACTIVITIES = {
    "New": [
        ("Call", "First call. They run everything on spreadsheets and want one place for it."),
        ("Email", "Sent the overview and three times for a demo."),
        ("Note", "Came to us through a customer's recommendation."),
        ("Call", "Left a voicemail and followed up by email."),
        ("Note", "They want to be up and running before the busy season."),
    ],
    "Qualified": [
        ("Call", "Went through what they need. About 40 people would use it."),
        ("Note", "Budget is approved for this quarter."),
        ("Email", "Sent the security questionnaire and our standard terms."),
        ("Call", "Demo went well. They asked about moving their old records over."),
        ("Note", "The finance team has the final say on this one."),
        ("Email", "Answered their questions about data storage."),
    ],
    "Proposal": [
        ("Email", "Sent the proposal with annual and quarterly pricing."),
        ("Call", "Walked through the proposal. They asked for two customer references."),
        ("Note", "Comparing us with one other supplier. Price is close."),
        ("Email", "Sent the references and an updated quote."),
        ("Call", "They would like the training included in the price."),
    ],
    "Negotiation": [
        ("Call", "Agreed the price. Legal is reading the terms."),
        ("Email", "Sent the contract with the changes they asked for."),
        ("Note", "They want to pay in two parts. Finance is fine with that."),
        ("Call", "One question left on the notice period, then they will sign."),
        ("Email", "Sent the order form to be signed."),
    ],
    "Won": [
        ("Email", "Sent the welcome pack and the onboarding dates."),
        ("Call", "Kickoff call. The first team starts next week."),
        ("Note", "Everyone has signed in. The first week went smoothly."),
    ],
    "Lost": [
        ("Note", "They are staying with their current system for another year."),
        ("Email", "Thanked them for their time and asked to stay in touch."),
    ],
}
CONTACT_ACTIVITIES = [
    ("Call", "Caught up on how things are going. Nothing needed right now."),
    ("Email", "Sent the case study they asked for."),
    ("Note", "Met at the regional trade show. Interested in a demo later in the year."),
    ("Note", "Prefers email to phone."),
    ("Call", "Asked for pricing for a team of 25."),
    ("Email", "Invited them to the next product webinar."),
    ("Note", "Moving to a new office in the spring, so they are easier to reach by mobile."),
    ("Call", "Introduced ourselves. They asked us to call again next month."),
    ("Email", "Shared the guide to getting a team started."),
]

# Days from today, what it is on, then what was logged.
# The 10 that are due within 7 days let the dashboard fit on one 1440x900 screen, as in the mockup.
FOLLOW_UPS = [
    (-11, "deal", "Email", "Chase the signed order form"),
    (-6, "deal", "Call", "Ask about the new start date"),
    (-4, "deal", "Email", "Send the security questionnaire"),
    (0, "deal", "Call", "Call back about the contract terms"),
    (0, "contact", "Email", "Send possible demo dates"),
    (1, "deal", "Call", "Walk through the proposal"),
    (2, "deal", "Email", "Confirm the number of seats"),
    (4, "contact", "Call", "Share two customer references"),
    (5, "deal", "Note", "Check that legal has signed"),
    (7, "contact", "Email", "Book a demo for next month"),
    (10, "contact", "Note", "Introduce them to the support team"),
    (12, "deal", "Call", "Ask how the trial is going"),
    (15, "deal", "Note", "Check that finance has the quote"),
    (18, "contact", "Note", "Send the new price list"),
    (26, "deal", "Email", "Plan the review meeting"),
]
FINISHED_FOLLOW_UPS = [
    "Send the meeting notes",
    "Call to confirm the demo time",
    "Send the revised quote",
    "Check they received the contract",
    "Ask who else should be on the call",
    "Send the data import template",
    "Arrange a call with their IT team",
]


@dataclass
class Size:
    organizations: int
    contacts: int
    activities: int
    open_deals: dict[str, int]
    won: int
    lost: int
    follow_ups: int = 1
    """How many times over to use the list of follow-ups."""


SAMPLE = Size(40, 120, 400, {"New": 9, "Qualified": 9, "Proposal": 8, "Negotiation": 6}, won=42, lost=16)
LARGE = Size(
    2_000,
    5_000,
    20_000,
    {"New": 220, "Qualified": 220, "Proposal": 200, "Negotiation": 160},
    won=850,
    lost=350,
    follow_ups=8,
)


@dataclass
class DealPlan:
    """A deal's life: the stages it went through, and the day it reached each one."""

    path: list[str]
    days: list[date]
    close_date: date
    organization: dict = field(default_factory=dict)


def load(conn: Connection, *, now: datetime, today: date, size: Size = SAMPLE) -> None:
    """Fills empty tables."""
    random = Random(SEED)
    log: list[dict] = []

    organization_rows = _organizations(random, size, _at(today - timedelta(days=430), 9))
    contact_rows = _contacts(random, size, organization_rows, _at(today - timedelta(days=425), 9))
    staff: dict[int, list[dict]] = {}
    for contact in contact_rows:
        staff.setdefault(contact["organization_id"], []).append(contact)

    plans = _deal_plans(random, size, today)
    # Some organizations buy more than others, and some have no deals yet
    buyers = organization_rows[: int(size.organizations * 0.85)]
    buyers = buyers * 3 + buyers[: size.organizations // 4] * 2
    random.shuffle(buyers)
    for plan, organization in zip(plans, buyers):
        plan.organization = organization
    plans.sort(key=lambda plan: plan.days[0])

    deal_rows = []
    bought: dict[int, int] = {}
    for deal_id, plan in enumerate(plans, 1):
        organization = plan.organization
        order = bought.get(organization["id"], 0)
        bought[organization["id"]] = order + 1
        deal = _deal(random, deal_id, plan, PRODUCTS[order % len(PRODUCTS)], staff.get(organization["id"], []), today)
        deal_rows.append(deal)
        times = _times_between(random, plan.days)
        deal["created_at"], deal["updated_at"] = times[0], times[-1]
        for (before, after), when in zip(zip(plan.path, plan.path[1:]), times[1:]):
            log.append(stage_change_entry(deal_id, before, after, when))
        if deal["stage"] == "Won":
            _win(deal, contact_rows, times[-1], log)
        elif deal["stage"] not in ("New", "Lost") and deal["main_contact_id"]:
            contact = contact_rows[deal["main_contact_id"] - 1]
            if contact["status"] == "Lead":
                contact["status"] = "Qualified"
    _set_positions(random, deal_rows)

    _log_follow_ups(random, size, deal_rows, contact_rows, now, today, log)
    _log_recent(random, deal_rows, contact_rows, now, log)
    _log_history(random, size, plans, contact_rows, now, today, log)
    log.sort(key=lambda entry: entry["occurred_at"])

    conn.execute(insert(organizations), organization_rows)
    conn.execute(insert(contacts), contact_rows)
    conn.execute(insert(deals), deal_rows)
    blank = dict.fromkeys(("contact_id", "deal_id", "follow_up_date", "from_stage", "to_stage"))
    conn.execute(insert(activities), [{"id": id, **blank, "done": False, **entry} for id, entry in enumerate(log, 1)])


def prepare() -> None:
    """Creates the database and fills it with the sample data, but only if it doesn't exist yet."""
    with db.engine().execution_options(writing=True).begin() as conn:
        if not inspect(conn).has_table(deals.name):
            db.metadata.create_all(conn)
            load(conn, now=clock.now(), today=clock.today())


def reset(size: Size = SAMPLE) -> None:
    """Replaces everything in the database. All or nothing, and safe while the app is running."""
    with db.engine().execution_options(writing=True).begin() as conn:
        db.metadata.create_all(conn)
        for table in reversed(db.metadata.sorted_tables):
            conn.execute(delete(table))
        load(conn, now=clock.now(), today=clock.today(), size=size)


def _organizations(random: Random, size: Size, created: datetime) -> list[dict]:
    names = [(name, industry) for industry, group in ORGANIZATIONS.items() for name in group]
    random.shuffle(names)
    if size.organizations > len(names):
        extra = [
            (f"{start}{end} {line}", industry)
            for start in NAME_STARTS
            for end in NAME_ENDS
            for industry, lines in LINES_OF_BUSINESS.items()
            for line in lines
        ]
        names += random.sample(extra, size.organizations - len(names))
    notes = [
        None,
        None,
        None,
        "Prefers to pay by invoice, 30 days.",
        "Runs on a tight schedule at the end of each month.",
        "Three offices, all on the same contract.",
        "Asks for a review call every quarter.",
    ]
    return [
        {
            "id": id,
            "name": name,
            "industry": industry,
            "website": f"https://{_domain(name)}" if random.random() < 0.92 else None,
            "notes": random.choice(notes),
            "created_at": created,
            "updated_at": created,
        }
        for id, (name, industry) in enumerate(names, 1)
    ]


def _contacts(random: Random, size: Size, organization_rows: list[dict], created: datetime) -> list[dict]:
    people = [(first, last) for first in FIRST_NAMES for last in LAST_NAMES]
    random.shuffle(people)
    # The large data set has more contacts than names, so a few people share one
    people = [people[index % len(people)] for index in range(size.contacts)]
    # Everyone has at least two contacts. A few people work for themselves.
    employers: list[dict | None] = [*organization_rows, *organization_rows]
    employers += random.choices(organization_rows, k=int(size.contacts * 0.95) - len(employers))
    employers += [None] * (size.contacts - len(employers))
    rows = []
    for id, ((first, last), employer) in enumerate(zip(people, employers), 1):
        domain = _domain(employer["name"]) if employer else f"{first}{last}.example".lower()
        rows.append(
            {
                "id": id,
                "name": f"{first} {last}",
                "email": f"{first}.{last}@{domain}".lower() if random.random() < 0.95 else None,
                "phone": f"({random.randint(201, 989)}) 555-{random.randint(100, 199):04}"
                if random.random() < 0.85
                else None,
                "job_title": random.choice(JOB_TITLES) if employer else "Consultant",
                "organization_id": employer["id"] if employer else None,
                "status": "Qualified" if random.random() < 0.18 else "Lead",
                "created_at": created,
                "updated_at": created,
            }
        )
    return rows


def _deal_plans(random: Random, size: Size, today: date) -> list[DealPlan]:
    plans = []
    # The dashboard's 12 months begin on the first day of the month 11 months ago
    first_day = date(today.year - (today.month < 12), today.month % 12 + 1, 1)
    history = (today - first_day).days

    for stage, count in size.open_deals.items():
        for number in range(count):
            start = random.randint(0, STAGES.index(stage)) if random.random() < 0.4 else 0
            path = list(STAGES[start : STAGES.index(stage) + 1])
            days = sorted(today - timedelta(days=random.randint(3, 20 + 18 * len(path))) for _ in path)
            late = number % 8 == 1
            close = today + timedelta(days=-random.randint(2, 18) if late else random.randint(4, 100))
            plans.append(DealPlan(path, [_weekday(day) for day in days], close))

    for stage, count in (("Won", size.won), ("Lost", size.lost)):
        # About one in seven closed in the last 30 days, so the board's last columns have cards in them
        recent = max(3, count // 7)
        for number in range(count):
            if number < recent:
                ago = 1 + int((number + random.random()) * 27 / recent)
            else:
                share = (number - recent + random.random()) / (count - recent)
                ago = 31 + int(share * (history - 30))
            closed = max(first_day, _weekday(today - timedelta(days=ago)))
            start = random.choice([0, 1, 1, 2, 2, 3])
            end = 3 if stage == "Won" else random.randint(start, 3)
            path = [*OPEN_STAGES[start : end + 1], stage]
            days = sorted(closed - timedelta(days=random.randint(3, 15 + 15 * len(path))) for _ in path[1:])
            plans.append(DealPlan(path, [*(_weekday(day) for day in days), closed], closed))
    return plans


def _deal(
    random: Random, id: int, plan: DealPlan, product: tuple[str, int, int], staff: list[dict], today: date
) -> dict:
    kind, low, high = product
    stage = plan.path[-1]
    probability = USUAL_PROBABILITY[stage]
    if is_open(stage) and random.random() < 0.15:
        probability += random.choice([-5, 5, 10])
    # Business is growing, so deals from a year ago are smaller than today's
    growth = 1.25 - 0.5 * min(1, max(0, (today - plan.close_date).days / 365))
    value = growth * random.triangular(low, high, low + (high - low) * 0.35)
    # Mostly one person per organization, who is the one we deal with
    contact = random.choice([staff[0], staff[0], random.choice(staff)]) if staff and random.random() < 0.96 else None
    short_name = " ".join(plan.organization["name"].split(" ")[:-1]).removesuffix(" &")
    return {
        "id": id,
        "name": f"{short_name} {kind}",
        "organization_id": plan.organization["id"],
        "main_contact_id": contact and contact["id"],
        "stage": stage,
        "probability": probability,
        "value": min(120_000, max(5_000, round(value / 500) * 500)),
        "close_date": plan.close_date,
    }


def _win(deal: dict, contact_rows: list[dict], when: datetime, log: list[dict]) -> None:
    """Makes the main contact a customer from their earliest win. Deals aren't handled in that order."""
    if deal["main_contact_id"] is None:
        return
    contact = contact_rows[deal["main_contact_id"] - 1]
    entry = customer_entry(contact["id"], when, deal["name"])
    if contact["status"] != "Customer":
        contact["status"] = "Customer"
        log.append(entry)
        return
    earlier = next(e for e in log if e.get("contact_id") == contact["id"])
    if when < earlier["occurred_at"]:
        earlier.update(entry)


def _set_positions(random: Random, deal_rows: list[dict]) -> None:
    for stage in STAGES:
        column = [deal for deal in deal_rows if deal["stage"] == stage]
        random.shuffle(column)
        if not is_open(stage):
            column.sort(key=lambda deal: deal["close_date"], reverse=True)
        for position, deal in enumerate(column):
            deal["position"] = position


def _log_follow_ups(random, size: Size, deal_rows, contact_rows, now: datetime, today: date, log) -> None:
    open_deals = [deal for deal in deal_rows if is_open(deal["stage"])]
    prospects = [contact for contact in contact_rows if contact["status"] != "Customer"]
    random.shuffle(open_deals)
    random.shuffle(prospects)
    for number, (due, on, kind, text) in enumerate(FOLLOW_UPS * size.follow_ups):
        logged = _weekday(today - timedelta(days=max(0, -due) + random.randint(1, 5)))
        target = {"deal_id": open_deals[number]["id"]} if on == "deal" else {"contact_id": prospects[number]["id"]}
        entry = _logged(kind, text, _at(logged, random.randint(9, 16), random.randint(0, 59)), **target)
        log.append({**entry, "follow_up_date": today + timedelta(days=due)})
    for text in FINISHED_FOLLOW_UPS * size.follow_ups:
        logged = _weekday(today - timedelta(days=random.randint(12, 60)))
        entry = _logged("Note", text, _at(logged, 11), contact_id=random.choice(contact_rows)["id"])
        log.append({**entry, "follow_up_date": logged + timedelta(days=random.randint(2, 7)), "done": True})


def _log_recent(random, deal_rows, contact_rows, now: datetime, log) -> None:
    """A few entries from the last day, so the dashboard always has something fresh on it."""
    customers = [contact for contact in contact_rows if contact["status"] == "Customer"]
    recent = [(28, "contact"), (53, "deal"), (190, "contact"), (1150, "deal"), (1320, "contact")]
    for number, (minutes, on) in enumerate(recent):
        when = now - timedelta(minutes=minutes)
        if on == "contact":
            kind, text = CONTACT_ACTIVITIES[number]
            log.append(_logged(kind, text, when, contact_id=random.choice(customers)["id"]))
        else:
            deal = random.choice([deal for deal in deal_rows if deal["stage"] in ("Proposal", "Negotiation")])
            kind, text = random.choice(STAGE_ACTIVITIES[deal["stage"]])
            log.append(_logged(kind, text, when, deal_id=deal["id"]))


def _log_history(random, size: Size, plans, contact_rows, now: datetime, today: date, log) -> None:
    """Fills up to the wanted number with notes, calls and emails that fit each deal's stage at the time."""
    options = []
    for deal_id, plan in enumerate(plans, 1):
        ends = [*plan.days[1:], min(plan.days[-1] + timedelta(days=25), today)]
        for stage, start, end in zip(plan.path, plan.days, ends):
            for kind, text in STAGE_ACTIVITIES[stage]:
                options.append((deal_id, kind, text, start, end))
    wanted = size.activities - len(log)
    for deal_id, kind, text, start, end in random.sample(options, min(int(wanted * 0.7), len(options))):
        day = _weekday(start + timedelta(days=random.randint(0, max(0, (end - start).days - 1))))
        # Never before the deal reached the stage, and never in the future
        when = max(_at(day, random.randint(9, 16), random.randint(0, 59)), _at(start, 17, 30))
        if when < now:
            log.append(_logged(kind, text, when, deal_id=deal_id))
    while len(log) < size.activities:
        kind, text = random.choice(CONTACT_ACTIVITIES)
        day = _weekday(today - timedelta(days=random.randint(2, 330)))
        when = _at(day, random.randint(9, 16), random.randint(0, 59))
        log.append(_logged(kind, text, when, contact_id=random.choice(contact_rows)["id"]))


def _logged(kind: str, text: str, when: datetime, **on: int) -> dict:
    return {"kind": kind, "description": text, "occurred_at": when, "created_at": when, "updated_at": when, **on}


def _times_between(random: Random, days: list[date]) -> list[datetime]:
    """A time in working hours on each day. Later stages get later hours, in case two share a day."""
    return [_at(day, 9 + min(hour, 7), random.randint(0, 59)) for hour, day in enumerate(days)]


def _at(day: date, hour: int, minute: int = 0) -> datetime:
    return datetime.combine(day, time(hour, minute)).astimezone()


def _weekday(day: date) -> date:
    """The day itself, or the Friday before a weekend."""
    return day - timedelta(days=max(0, day.weekday() - 4))


def _domain(name: str) -> str:
    # .example is reserved, so these addresses can never belong to anyone
    return "".join(letter for letter in name.lower() if letter.isalnum()) + ".example"


if __name__ == "__main__":
    large = "--large" in sys.argv[1:]
    reset(LARGE if large else SAMPLE)
    print(f"The database now has the {'large data set' if large else 'sample data'}.")
