"""
Metric — «entity»
Responsabilidade única: armazenar um snapshot dos 4 Golden Signals
coletados de um APIEndpoint em um instante de tempo.
"""
from sqlalchemy import Column, String, Float, Integer, Boolean, DateTime, Text, ForeignKey, func
from sqlalchemy.orm import relationship
from models.database import Base
import uuid


class Metric(Base):
    """
    Snapshot dos 4 Golden Signals de um APIEndpoint.
    Armazenado em TimescaleDB (hypertable particionada por 'time').
    """
    __tablename__ = "metrics"

    id           = Column(String, nullable=False, default=lambda: str(uuid.uuid4()))
    endpoint_id  = Column(
        String,
        ForeignKey("api_endpoints.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    time         = Column(DateTime(timezone=True), nullable=False, server_default=func.now())

    # Golden Signal: Latency
    latency_ms   = Column(Float,   nullable=False)

    # Golden Signal: Traffic
    request_count = Column(Integer, nullable=False, default=1)

    # Golden Signal: Errors
    status_code  = Column(Integer,  nullable=False)
    is_error     = Column(Boolean,  nullable=False, default=False)
    is_timeout   = Column(Boolean,  nullable=False, default=False)
    error_message = Column(Text)

    # Golden Signal: Saturation (proxy via payload size)
    payload_size = Column(Integer, default=0)

    __table_args__ = (
        __import__('sqlalchemy').PrimaryKeyConstraint('time', 'id'),
    )

    endpoint = relationship("APIEndpoint", back_populates="metrics")
