import os
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

DATABASE_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "oceanlens.db")
DATABASE_URL = f"sqlite:///{os.path.abspath(DATABASE_FILE)}"

engine = create_engine(
    DATABASE_URL, 
    connect_args={"check_same_thread": False}, # SQLite specific for multi-threading
    echo=False
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def get_db():
    """Dependency for FastAPI route handlers."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def init_db():
    """Create all database tables."""
    import backend.database.models # Ensure models are loaded
    Base.metadata.create_all(bind=engine)
