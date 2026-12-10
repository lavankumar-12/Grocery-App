const Product = require('../models/Product')

const createProduct = async (req, res) => {
  try {
    const { name, desc, price, category, unit } = req.body

    const check = await Product.findOne({ name })
    if (check) {
      return res.status(409).json({ msg: 'product already exists' })
    }

    const image = req.file ? `/uploads/${req.file.filename}` : null
    const product = await Product.create({
      name,
      desc,
      price,
      category,
      unit,
      image,
      createdBy: req.adminId,
    })

    const populated = await product.populate('createdBy', 'name email')
    return res.status(200).json({ msg: 'product added', products: populated })
  } catch (error) {
    console.error(error.message)
    return res.status(500).json({ msg: error.message })
  }
}

const getProducts = async (req, res) => {
  try {
    const newProducts = await Product.find()
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 })
    return res.status(200).json({
      msg: 'products fetched successflly',
      products: newProducts,
    })
  } catch (error) {
    console.error(error.message)
    return res.status(500).json({ msg: error.message })
  }
}

const updateProduct = async (req, res) => {
  try {
    const { id } = req.params
    const product = await Product.findById(id)

    if (!product) {
      return res.status(404).json({ msg: 'Product not found' })
    }

    if (!product.createdBy || product.createdBy.toString() !== req.adminId.toString()) {
      return res
        .status(403)
        .json({ msg: 'Only the admin who uploaded this product can edit it' })
    }

    const { name, desc, price, category, unit } = req.body

    if (name !== undefined && name.trim()) {
      const trimmedName = name.trim()
      const duplicate = await Product.findOne({
        name: trimmedName,
        _id: { $ne: product._id },
      })
      if (duplicate) {
        return res.status(409).json({ msg: 'Another product with this name already exists' })
      }
      product.name = trimmedName
    }

    if (desc !== undefined) product.desc = desc.trim()
    if (price !== undefined) {
      const numericPrice = Number(price)
      if (Number.isNaN(numericPrice) || numericPrice <= 0) {
        return res.status(400).json({ msg: 'Price must be greater than 0' })
      }
      product.price = numericPrice
    }
    if (category !== undefined) product.category = category
    if (unit !== undefined) product.unit = unit
    if (req.file) {
      product.image = `/uploads/${req.file.filename}`
    }

    await product.save()
    const populated = await product.populate('createdBy', 'name email')

    return res.status(200).json({
      msg: 'Product updated successfully',
      product: populated,
    })
  } catch (error) {
    console.error(error.message)
    return res.status(500).json({ msg: error.message })
  }
}

module.exports = { createProduct, getProducts, updateProduct }
