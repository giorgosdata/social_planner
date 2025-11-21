import random
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlmodel import SQLModel, Field, create_engine, Session, select

# -----------------------
# FastAPI app setup
# -----------------------
app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# -----------------------
# Database setup (SQLite)
# -----------------------
DATABASE_URL = "sqlite:///./social_planner.db"
engine = create_engine(DATABASE_URL, echo=False)


class Post(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    title: str
    caption: str
    hashtags: str
    date: str
    status: str = "planned"  # planned / posted


def create_db_and_tables():
    SQLModel.metadata.create_all(engine)


def get_session():
    with Session(engine) as session:
        yield session


@app.on_event("startup")
def on_startup():
    create_db_and_tables()


# -----------------------
# Schemas
# -----------------------
class PostCreate(BaseModel):
    title: str
    caption: str
    hashtags: str
    date: str


class CaptionRequest(BaseModel):
    title: str
    hashtags: str | None = None
    tone: str | None = None  # funny / motivational / educational / edgy


# -----------------------
# Routes (CRUD)
# -----------------------
@app.get("/")
def read_root():
    return {"message": "Social Planner API running with DB + local captions!"}


@app.get("/posts")
def get_posts(session: Session = Depends(get_session)):
    posts = session.exec(select(Post)).all()
    return posts


@app.post("/posts")
def create_post(post_data: PostCreate, session: Session = Depends(get_session)):
    post = Post(
        title=post_data.title,
        caption=post_data.caption,
        hashtags=post_data.hashtags,
        date=post_data.date,
        status="planned",
    )
    session.add(post)
    session.commit()
    session.refresh(post)
    return {"message": "Post added successfully!", "post": post}


@app.patch("/posts/{post_id}/status")
def update_post_status(post_id: int, status: str, session: Session = Depends(get_session)):
    post = session.get(Post, post_id)
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")

    post.status = status
    session.add(post)
    session.commit()
    session.refresh(post)
    return {"message": "Status updated", "post": post}


@app.delete("/posts/{post_id}")
def delete_post(post_id: int, session: Session = Depends(get_session)):
    post = session.get(Post, post_id)
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")

    session.delete(post)
    session.commit()
    return {"message": "Post deleted"}


# -----------------------
# Local "AI" Caption Generator (χωρίς API)
# -----------------------
def make_local_captions(title: str, hashtags: str | None, tone: str | None):
    base_title = title.strip()
    tags = (hashtags or "").strip()

    tone = (tone or "").lower()

    emojis_by_tone = {
        "default": ["🔥", "✨", "🎯", "🚀", "😈", "📲", "⚡"],
        "funny": ["😂", "🤣", "😅", "🤡", "😜", "🙃"],
        "motivational": ["💪", "🚀", "🌟", "🧠", "🏆", "🔥"],
        "educational": ["📚", "🧠", "📝", "💡", "📊"],
        "edgy": ["😈", "🧨", "💣", "🥶", "😤"],
    }

    if tone == "funny":
        emo = emojis_by_tone["funny"]
    elif tone == "motivational":
        emo = emojis_by_tone["motivational"]
    elif tone == "educational":
        emo = emojis_by_tone["educational"]
    elif tone == "edgy":
        emo = emojis_by_tone["edgy"]
    else:
        emo = emojis_by_tone["default"]

    def pick_emoji(n=2):
        return " ".join(random.sample(emo, k=min(n, len(emo))))

    # μικρά τυχαία κομμάτια κειμένου για variety
    hooks = [
        "Κανείς δεν στο είπε έτσι πριν",
        "Αυτό πρέπει να το δεις",
        "Πραγματική ιστορία",
        "Hot take",
        "POV",
        "Αν είσαι σοβαρός με αυτό",
        "Αλήθεια τώρα",
    ]

    actions = [
        "σώσε το για μετά",
        "δοκίμασέ το σήμερα",
        "στείλ' το σε έναν φίλο",
        "χτύπα follow για part 2",
        "άφησε ένα 💬 αν θες part 2",
        "πες μου αν διαφωνείς",
    ]

    endings = [
        "Πάμε;",
        "Κανείς δεν το κάνει έτσι.",
        "Θα το δοκίμαζες;",
        "Θα το έκανες διαφορετικά;",
        "Μην το σκρολάρεις απλά.",
    ]

    # φτιάχνουμε πολλά διαφορετικά templates
    templates = [
        lambda: f"{base_title} {pick_emoji()}",
        lambda: f"{random.choice(hooks)}: {base_title.lower()} {pick_emoji(1)}",
        lambda: f"{base_title} → {random.choice(actions)} {pick_emoji(1)}",
        lambda: f"{base_title}? {random.choice(endings)} {pick_emoji(1)}",
        lambda: f"{base_title} σε {random.choice([3,5,7])} βήματα {pick_emoji(1)}",
        lambda: f"{base_title} αλλά κανείς δεν στο εξηγεί έτσι {pick_emoji(1)}",
        lambda: f"Εκεί που όλοι σταματάνε, εσύ κάνε {base_title.lower()} {pick_emoji(1)}",
    ]

    # παράγουμε 3 τυχαίες λεζάντες
    random.shuffle(templates)
    captions = []
    for t in templates[:3]:
        c = t().strip()
        if tags:
            c += f" {tags}"
        captions.append(c)

    return captions
@app.post("/generate_caption")
def generate_caption(request: CaptionRequest):
    captions = make_local_captions(request.title, request.hashtags, request.tone)
    return {"captions": captions}
# -----------------------
# End of file
if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
# -----------------------   
# End of file
