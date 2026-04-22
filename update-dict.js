const fs = require("fs")

const locales = ["en", "fr", "ar"]

const adminMarketingAssets = {
  header: {
    title: "Marketing Assets",
    description: "Manage images and videos for marketing.",
    newBtn: "Add Asset",
  },
  filters: {
    search: "Search assets...",
    type: "All Types",
    typeImage: "Image",
    typeVideo: "Video",
    status: "All Statuses",
    statusDraft: "Draft",
    statusPublished: "Published",
    statusArchived: "Archived",
  },
  list: {
    empty: {
      title: "No assets found",
      description: "Upload an image or add a video URL.",
    },
    table: {
      thumbnail: "Media",
      title: "Title",
      type: "Type",
      status: "Status",
      createdAt: "Date",
    },
    labels: {
      image: "Image",
      video: "Video",
      noMedia: "None",
    },
    actions: {
      edit: "Edit",
      delete: "Delete",
      publish: "Activate",
      archive: "Deactivate",
      draft: "Draft",
      deletedToast: "Asset deleted.",
      publishedToast: "Asset activated.",
      archivedToast: "Asset deactivated.",
      draftedToast: "Asset drafted.",
    },
  },
  form: {
    detailsTitle: "Asset Details",
    detailsDescription: "Basic info about this marketing asset.",
    titleLabel: "Title",
    titlePlaceholder: "Enter asset title",
    descriptionLabel: "Description",
    descriptionPlaceholder: "Optional description",
    typeLabel: "Asset Type",
    typePlaceholder: "Select type",
    typeImage: "Image",
    typeVideo: "Video",
    statusLabel: "Status",
    statusPlaceholder: "Select status",
    statusDraft: "Draft",
    statusPublished: "Published",
    statusArchived: "Archived",
    tagsLabel: "Tags",
    tagsPlaceholder: "Select tags",
    imageTitle: "Image Upload",
    imageDescription: "Upload a high-quality image.",
    imageAlt: "Asset Image",
    videoTitle: "Video Link",
    videoDescription: "Paste a YouTube video URL.",
    videoUrlLabel: "YouTube URL",
    videoUrlPlaceholder: "https://youtube.com/...",
    cancel: "Cancel",
    createCta: "Create Asset",
    updateCta: "Update Asset",
  },
  toasts: {
    created: "Asset created successfully.",
    updated: "Asset updated successfully.",
  },
}

const sellerMarketingAssets = {
  header: {
    title: "Marketing Board",
    description: "Browse and save marketing materials.",
  },
  filters: {
    search: "Search assets...",
    type: "All Types",
    status: "All Statuses",
  },
  board: {
    empty: {
      title: "No assets found",
    },
  },
}

locales.forEach((loc) => {
  const adminPath = `src/data/dictionaries/${loc}/dashboards/admin.json`
  const sellerPath = `src/data/dictionaries/${loc}/dashboards/seller.json`

  if (fs.existsSync(adminPath)) {
    const adminData = JSON.parse(fs.readFileSync(adminPath, "utf8"))
    if (!adminData.adminDashboard) adminData.adminDashboard = {}
    adminData.adminDashboard.marketingAssets = adminMarketingAssets
    fs.writeFileSync(adminPath, JSON.stringify(adminData, null, 2))
  }

  if (fs.existsSync(sellerPath)) {
    const sellerData = JSON.parse(fs.readFileSync(sellerPath, "utf8"))
    if (!sellerData.sellerDashboard) sellerData.sellerDashboard = {}
    sellerData.sellerDashboard.marketingAssets = sellerMarketingAssets
    fs.writeFileSync(sellerPath, JSON.stringify(sellerData, null, 2))
  }
})
