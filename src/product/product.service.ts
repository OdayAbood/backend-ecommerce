import { Injectable, Logger } from '@nestjs/common';
import { errorResponse } from 'src/common/errors';
import { Model, Types } from 'mongoose';
import { Product, ProductDocument } from 'src/schemas/productSchema';
import { InjectModel } from '@nestjs/mongoose';
import { CreateProduct } from './ProductDto/CreateProduct.Dto';
import { UpdateProduct } from './ProductDto/Update.Product.Dto';

@Injectable()
export class ProductService {
  private readonly logger = new Logger(ProductService.name);
    constructor(@InjectModel(Product.name) private productModel: Model<ProductDocument>, ){}

    async addNewProduct( product: CreateProduct){
        const { name, price, amount} = product;
        if(!name || typeof price !== 'number' || typeof amount !== 'number'){
            return {success: false, message: "All Fields Are Required"}
        }
        try{
            // Only the three known fields are saved, whatever else the client sent.
            const newProduct = await this.productModel.create({ name, price, amount });
            return {success: true, message: "The Product Add it ", newProduct}
        }
        catch(err){
            return errorResponse(this.logger, err)
        }
    }
    async deleteProduct(id: string ){
        if(!Types.ObjectId.isValid(id)) return {success: false, message: "Invalid Product Id"}
        try{
            const delProduct = await this.productModel.findByIdAndDelete(id);
            if(delProduct?.name){
                return {success: true, message: "The Product Delete it"}
            }
            return {success: false, message: "The Product Is Not Exist" }
        }
        catch(err){
            return errorResponse(this.logger, err)

        }
    }

    async updateProduct(id: string, product: UpdateProduct){
        if(!Types.ObjectId.isValid(id)) return {success: false, message: "Invalid Product Id"}

        // Build the update by hand: a client can not change any other field of the document.
        const { name, price, amount } = product;
        const changes: UpdateProduct = {};
        if(name !== undefined) changes.name = name;
        if(price !== undefined) changes.price = price;
        if(amount !== undefined) changes.amount = amount;
        if(Object.keys(changes).length === 0){
            return { success: false, message: "You Should Update At Least on Thing"}
        }
        try {
            const updateProduct = await this.productModel.findByIdAndUpdate(id, changes, {new: true})
            if(updateProduct?.name){
                return {success: true, message: "The Product Is Updated", updateProduct }
            }
            return { success: false, message: "The Product Is Not Found"}
        }
        catch(err){
             return errorResponse(this.logger, err)
        }
    }
    async getAllProduct(){
        try {
            const products = await this.productModel.find();
            if(products.length === 0){
                return {success: false, message: "There Is No Product Yet "}
            }
            return { success: true, message: "All Product Are Here", products}
        }
        catch(err){
            return errorResponse(this.logger, err)
        }
    }
}
