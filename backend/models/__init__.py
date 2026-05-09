"""
Pacote de modelos SQLAlchemy do SREye.
Importar todos aqui garante que o Base.metadata os conheça
antes de create_all() ser chamado.
"""
from models.api_definition import APIDefinition   # noqa: F401
from models.api_endpoint   import APIEndpoint      # noqa: F401
from models.service        import Service, ServiceEndpoint  # noqa: F401
from models.metric         import Metric           # noqa: F401
from models.slo            import SLO              # noqa: F401
from models.alert          import Alert            # noqa: F401
