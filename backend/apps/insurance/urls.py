from django.urls import path

from apps.insurance.views import InsuranceClaimDetailView, InsuranceClaimListCreateView

urlpatterns = [
    path("insurance/claims/", InsuranceClaimListCreateView.as_view(), name="insurance-claim-list"),
    path("insurance/claims/<uuid:pk>/", InsuranceClaimDetailView.as_view(), name="insurance-claim-detail"),
]
