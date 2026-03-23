use anchor_lang::prelude::*;

declare_id!("5h8qNVKFsdv2dBd49YiKUBKZgi3k5LYhxJHYGsDHQ34G");

#[program]
pub mod event_fi {
    use super::*;

    // 1. ORGANIZADOR CREA EVENTO
    pub fn create_event(ctx: Context<CreateEvent>, name: String, price: u64) -> Result<()> {
        let event = &mut ctx.accounts.event;
        event.organizer = *ctx.accounts.organizer.key;
        event.name = name;
        event.price = price;
        event.is_active = true;
        Ok(())
    }

    // 2. USUARIO COMPRA TICKET (Transferencia On-Chain)
    pub fn buy_ticket(ctx: Context<BuyTicket>) -> Result<()> {
        let event = &mut ctx.accounts.event;
        let ticket = &mut ctx.accounts.ticket;

        // Transferencia de SOL al organizador
        let cpi_context = anchor_lang::system_program::Transfer {
            from: ctx.accounts.buyer.to_account_info(),
            to: ctx.accounts.organizer.to_account_info(),
        };
        anchor_lang::system_program::transfer(
            CpiContext::new(ctx.accounts.system_program.to_account_info(), cpi_context),
            event.price,
        )?;

        ticket.owner = *ctx.accounts.buyer.key;
        ticket.event = event.key();
        ticket.is_used = false;
        Ok(())
    }
}

#[account]
pub struct Event {
    pub organizer: Pubkey,
    pub name: String,
    pub price: u64,
    pub is_active: bool,
}

#[account]
pub struct Ticket {
    pub owner: Pubkey,
    pub event: Pubkey,
    pub is_used: bool,
}

#[derive(Accounts)]
#[instruction(name: String)]
pub struct CreateEvent<'info> {
    #[account(init, payer = organizer, space = 8 + 32 + 40 + 8 + 1, seeds = [b"event", name.as_bytes()], bump)]
    pub event: Account<'info, Event>,
    #[account(mut)]
    pub organizer: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct BuyTicket<'info> {
    #[account(mut)]
    pub event: Account<'info, Event>,
    #[account(init, payer = buyer, space = 8 + 32 + 32 + 1)]
    pub ticket: Account<'info, Ticket>,
    #[account(mut)]
    pub buyer: Signer<'info>,
    #[account(mut)]
    pub organizer: SystemAccount<'info>,
    pub system_program: Program<'info, System>,
}