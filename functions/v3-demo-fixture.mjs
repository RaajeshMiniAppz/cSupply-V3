export const DATASET_ID='v3-demo-20270101';
export const V3_DEMO_FIXTURE=Object.freeze({
  "_meta": {
    "datasetId": "v3-demo-20270101",
    "schemaVersion": 1,
    "isDemo": true,
    "environment": "V3 demonstration only",
    "createdFor": "cSupply V3 usability and tenant workflow QA",
    "destructiveOperationsAllowed": false,
    "authoritativeBusinessData": false,
    "removableAsSingleSubtree": true
  },
  "vendors": {
    "demo-vendor-supplies": {
      "id": "demo-vendor-supplies",
      "name": "Sample Site Supplies",
      "status": "active",
      "isDemo": true,
      "categories": [
        "Safety",
        "Materials"
      ],
      "location": "Chennai"
    },
    "demo-vendor-rentals": {
      "id": "demo-vendor-rentals",
      "name": "Sample Equipment Rentals",
      "status": "active",
      "isDemo": true,
      "categories": [
        "Rentals",
        "Equipment"
      ],
      "location": "Chennai"
    }
  },
  "catalog": {
    "demo-vendor-supplies": {
      "demo-helmet": {
        "id": "demo-helmet",
        "name": "Safety Helmet",
        "type": "purchase",
        "unit": "piece",
        "price": 499,
        "stock": 120,
        "isDemo": true
      },
      "demo-gloves": {
        "id": "demo-gloves",
        "name": "Heavy Duty Work Gloves",
        "type": "purchase",
        "unit": "pair",
        "price": 349,
        "stock": 90,
        "isDemo": true
      },
      "demo-cement": {
        "id": "demo-cement",
        "name": "Cement 50kg",
        "type": "purchase",
        "unit": "bag",
        "price": 420,
        "stock": 160,
        "isDemo": true
      }
    },
    "demo-vendor-rentals": {
      "demo-generator": {
        "id": "demo-generator",
        "name": "Portable Generator",
        "type": "rental",
        "unit": "day",
        "price": 4500,
        "availableUnits": 3,
        "isDemo": true
      },
      "demo-scaffold": {
        "id": "demo-scaffold",
        "name": "Scaffolding Set",
        "type": "rental",
        "unit": "week",
        "price": 1200,
        "availableUnits": 9,
        "isDemo": true
      }
    }
  },
  "customers": {
    "demo-customer-site": {
      "id": "demo-customer-site",
      "name": "Example Construction Site",
      "vendorId": "demo-vendor-supplies",
      "status": "active",
      "isDemo": true
    }
  },
  "orders": {
    "demo-order-1001": {
      "id": "demo-order-1001",
      "vendorId": "demo-vendor-supplies",
      "customerId": "demo-customer-site",
      "status": "placed",
      "amount": 5988,
      "currency": "INR",
      "lines": [
        {
          "productId": "demo-helmet",
          "qty": 12,
          "unitPrice": 499
        }
      ],
      "isDemo": true
    },
    "demo-order-1002": {
      "id": "demo-order-1002",
      "vendorId": "demo-vendor-rentals",
      "customerId": "demo-customer-site",
      "status": "awaiting_review",
      "amount": 3600,
      "currency": "INR",
      "lines": [
        {
          "productId": "demo-scaffold",
          "qty": 1,
          "periods": 3,
          "unitPrice": 1200
        }
      ],
      "isDemo": true
    }
  },
  "documents": {
    "demo-proforma-1002": {
      "id": "demo-proforma-1002",
      "orderId": "demo-order-1002",
      "kind": "proforma",
      "state": "draft_unissued",
      "amount": 3600,
      "currency": "INR",
      "isDemo": true
    }
  },
  "payments": {},
  "onboarding": {
    "demo-invitation-01": {
      "requestedRole": "customer",
      "status": "pending",
      "requestedVendorId": "demo-vendor-supplies",
      "isDemo": true
    }
  },
  "notes": "All data belongs to a single removable /Versions/Version3_0/demoFixtures/v3-demo-20270101 subtree. Fake users are never created in Firebase Auth or privileged memberships."
});
export function validateDemoMarker(data){
 const m=data?._meta;
 return Boolean(data&&m&&m.datasetId===DATASET_ID&&m.schemaVersion===1&&m.isDemo===true&&m.removableAsSingleSubtree===true&&m.authoritativeBusinessData===false);
}
export function summarizeDemoDataset(data){
 const count=o=>o&&typeof o==='object'?Object.keys(o).length:0;
 return {vendors:count(data?.vendors),customers:count(data?.customers),orders:count(data?.orders),documents:count(data?.documents),products:Object.values(data?.catalog||{}).reduce((sum,x)=>sum+count(x),0)};
}