from app.models.audit import AuditLog
from app.models.core import Department, Role, SalesRegion, SalesRegionManager, Tenant, User
from app.models.crm import (
    Customer,
    ExhibitionEvent,
    FollowUp,
    Lead,
    Opportunity,
    PotentialCustomer,
    ProjectRegistration,
)

__all__ = [
    "AuditLog",
    "Department",
    "Customer",
    "ExhibitionEvent",
    "FollowUp",
    "Lead",
    "Opportunity",
    "PotentialCustomer",
    "ProjectRegistration",
    "Role",
    "SalesRegion",
    "SalesRegionManager",
    "Tenant",
    "User",
]
