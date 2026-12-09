import { Injectable, Logger } from '@nestjs/common';
import { errorResponse } from 'src/common/errors';
import { CreateCardDto } from './dto/create-card.dto';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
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
    console.log(createCardDto)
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
  async transacte(id: string, user, balance){
    if(balance <= 0) return { success: false, message: "The Amount Should Be Postive"}
    try{
      const senderCard = await this.cardModel.findOne({userid: user._id});
      const recieverCard = await this.cardModel.findById({_id: id});
      console.log(senderCard, recieverCard)
      if(!senderCard || !recieverCard) return { success: false, message: " Check The Id Of the Reciver Or The Sender"}
      const senderBalance = senderCard.availableBalance;
      const recieverBalance = recieverCard.availableBalance
      console.log("senderBalance: ", senderBalance, "balance: ", balance.balance, "----", senderBalance - balance.balance, typeof balance.balance)
      if(senderBalance < balance.balance) return { success: false, message: " You Do Not Have This Balance"}
      const sender = await this.cardModel.findByIdAndUpdate({_id: senderCard._id},  {availableBalance: senderBalance - balance.balance}, { new: true});
      const reciver = await this.cardModel.findByIdAndUpdate({_id: recieverCard._id},  {availableBalance: recieverBalance + balance.balance}, { new: true});
      console.log(reciver, sender)
      if (typeof sender === "undefined" || sender === null || typeof reciver === "undefined" || reciver === null) return { success: false, message: " Some Thing Going Wrpong"}
      const senderFund = await this.fundModel.create({cardid: senderCard._id, fund: balance.balance, type: "sending transaction"})
      const reciverFund = await this.fundModel.create({cardid: recieverCard._id, fund: balance.balance, type: "reciving transaction"})
      console.log(senderFund, reciverFund)
      if(!senderFund || ! reciverFund) return { success: false, message: "The Transaction Have Being Failed"}
      return { success: true, message: "The Transaction Made It Correctly", sender, reciver, senderFund, reciverFund}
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
