const Product = require('../models/Product')

const serachProducts = async (req,res)=>{
    try{
        const {search} = req.query

        if(!search){
            return res.status(400).json({msg:"search not found"}) 
        }
        const products = await Product.find({
            name:{$regex:search,$options:"i"}
        }).populate('createdBy', 'name email')
        res.status(200).json({search:products})
    }
    catch(err){
        res.status(500).json({msg:err.message})
    }
}

module.exports = serachProducts