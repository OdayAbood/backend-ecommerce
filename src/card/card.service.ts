import { Injectable, Logger } from '@nestjs/common';
import { errorResponse } from 'src/common/errors';
import { CreateCardDto } from './dto/create-card.dto';
import { TransferDto } from './dto/transfer.dto';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Card, CardDocument } from 'src/schemas/card.schema';
import { User, UserDocumnet } from 'src/schemas/userSchema';
import { Fund, FundDocument } from 'src/schemas/fund.schema';
import * as argon2 from 'argon2';

@Injectable()
export class CardService {
  private readonly logger = new Logger(CardService.name);
  constructor( @InjectModel( Card.name ) 
  private cardModel: Model<CardDocument>,
  @InjectModel(User.name) 
  private userModel: Model<UserDocumnet>,
  @InjectModel(Fund.name) private fundModel: Model<FundDocument>
){}

  async create(createCardDto: CreateCardDto, user) {

    const { password, secretKey, pinCard}= createCardDto;
    if(!password || !secretKey || !pinCard){
      return { success: false, message: "All Fields Are Required"}
    }
    try {
      if(user.haveCard) return { success: false, message: "The User Is Already Have A Card"}
      const userid = user._id;
      // The three card secrets are stored as argon2 hashes, never as plain text.
      const newCard = {
        password: await argon2.hash(password),
        secretKey: await argon2.hash(secretKey),
        pinCard: await argon2.hash(pinCard),
        userid
      };
      const card = await this.cardModel.create(newCard);
      await this.userModel.findByIdAndUpdate(userid, {haveCard: true});
      return { success: true, message: " Your Crad Created Successfuly", card: this.toPublicCard(card)}

    }
    catch(err){
      return errorResponse(this.logger, err)
    }
  }

  async findOne(id: string) {
    return `This action returns a #${id} card`;
  }

  async getCard(user){
    try { 
      const card = await this.cardModel.findOne({userid: user._id});
      if(!card) return { success: false, message: " You Do Not Have A Card"}
      return { success: true, message: "Here IS Your Card", card: this.toPublicCard(card)}
    }
    catch(err){
      return errorResponse(this.logger, err)
    }
  }
  async transacte(receiverCardId: string, user, dto: TransferDto){
    const amount = dto?.balance;
    if(typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0){
      return { success: false, message: "The Amount Should Be A Positive Number"}
    }
    if(!Types.ObjectId.isValid(receiverCardId)){
      return { success: false, message: "Invalid Receiver Card Id"}
    }
    try{
      const senderCard = await this.cardModel.findOne({userid: user._id});
      if(!senderCard) return { success: false, message: "You Do Not Have A Card"}
      if(String(senderCard._id) === receiverCardId){
        return { success: false, message: "You Cannot Transfer Money To Your Own Card"}
      }
      const receiverCard = await this.cardModel.findById(receiverCardId);
      if(!receiverCard) return { success: false, message: "The Receiver Card Does Not Exist"}

      // 1) Debit the sender ONLY IF the balance is enough. The check and the
      //    update happen in one atomic database operation, so two requests at
      //    the same time can not spend the same money twice.
      const sender = await this.cardModel.findOneAndUpdate(
        { _id: senderCard._id, availableBalance: { $gte: amount } },
        { $inc: { availableBalance: -amount } },
        { new: true },
      );
      if(!sender) return { success: false, message: "You Do Not Have This Balance"}

      // 2) Credit the receiver.
      const receiver = await this.cardModel.findOneAndUpdate(
        { _id: receiverCard._id },
        { $inc: { availableBalance: amount } },
        { new: true },
      );
      if(!receiver){
        // The credit failed: give the money back to the sender.
        await this.cardModel.findOneAndUpdate(
          { _id: senderCard._id },
          { $inc: { availableBalance: amount } },
        );
        return { success: false, message: "The Transaction Have Being Failed"}
      }

      // 3) Keep a record for both cards.
      await this.fundModel.create({cardid: senderCard._id, fund: amount, type: "sending transaction", status: "Completed"})
      await this.fundModel.create({cardid: receiverCard._id, fund: amount, type: "reciving transaction", status: "Completed"})

      // Only the sender's own new balance is returned (never the other card).
      return { success: true, message: "The Transaction Made It Correctly", balance: sender.availableBalance}
    }
    catch(err){
      return errorResponse(this.logger, err)
    }
  }

  // Only these fields may leave the server. Secrets (password, secretKey, pinCard) never do.
  private toPublicCard(card: any) {
    return { id: card._id, availableBalance: card.availableBalance }
  }

}
