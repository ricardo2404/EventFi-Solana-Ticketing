use anchor_lang::prelude::*;
use anchor_lang::system_program::{transfer, Transfer};

// Tu ID único generado por el Codespace
declare_id!("DMLD7zoMg5AZYk57CRdFsmhvGNaRYNpcNyXoxX9F4fEi");

#[program]
pub mod ticketing {
    use super::*;

    // 1. CREAR UN EVENTO
    pub fn create_event(ctx: Context<CreateEvent>, name: String, ticket_price: u64) -> Result<()> {
        let event = &mut ctx.accounts.event;
        event.organizer = ctx.accounts.organizer.key();
        event.name = name;
        event.ticket_price = ticket_price;
        event.tickets_sold = 0;
        
        msg!("Evento creado exitosamente: {}", event.name);
        msg!("Precio del boleto: {} lamports", event.ticket_price);
        Ok(())
    }

    // 2. COMPRAR UN BOLETO
    pub fn buy_ticket(ctx: Context<BuyTicket>) -> Result<()> {
        let event = &mut ctx.accounts.event;
        let amount = event.ticket_price;
        
        // A) Transferir SOL del comprador al organizador
        let cpi_context = CpiContext::new(
            ctx.accounts.system_program.to_account_info(),
            Transfer {
                from: ctx.accounts.buyer.to_account_info(),
                to: ctx.accounts.organizer.to_account_info(),
            },
        );
        transfer(cpi_context, amount)?;

        // B) Actualizar estadísticas del evento
        event.tickets_sold = event.tickets_sold.checked_add(1).unwrap();

        // C) Registrar el boleto a nombre del comprador (Recibo On-Chain)
        let ticket = &mut ctx.accounts.ticket;
        ticket.owner = ctx.accounts.buyer.key();
        ticket.event = event.key();

        msg!("Boleto vendido a: {}", ticket.owner);
        Ok(())
    }
}

// --- ESTRUCTURAS DE VALIDACIÓN (CONTEXTOS) ---

#[derive(Accounts)]
#[instruction(name: String)]
pub struct CreateEvent<'info> {
    #[account(mut)]
    pub organizer: Signer<'info>,
    
    // Creamos una PDA (Program Derived Address) para el evento.
    // Esto es como crear una "tabla" en la base de datos exclusiva para este evento.
    #[account(
        init,
        payer = organizer,
        space = 8 + 32 + 4 + 50 + 8 + 4, // Espacio en bytes que ocuparán los datos
        seeds = [b"event", organizer.key().as_ref(), name.as_bytes()],
        bump
    )]
    pub event: Account<'info, Event>,
    
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct BuyTicket<'info> {
    #[account(mut)]
    pub buyer: Signer<'info>,
    
    /// CHECK: Confiamos en esta cuenta porque forzamos a que sea la del organizador del evento
    #[account(mut, address = event.organizer)]
    pub organizer: AccountInfo<'info>,

    #[account(mut)]
    pub event: Account<'info, Event>,

    // Creamos una PDA para el boleto del usuario
    #[account(
        init,
        payer = buyer,
        space = 8 + 32 + 32,
        seeds = [b"ticket", event.key().as_ref(), buyer.key().as_ref()],
        bump
    )]
    pub ticket: Account<'info, Ticket>,

    pub system_program: Program<'info, System>,
}

// --- MODELOS DE DATOS (ESTADO DE LA BLOCKCHAIN) ---

#[account]
pub struct Event {
    pub organizer: Pubkey,
    pub name: String,
    pub ticket_price: u64, // En lamports (1 SOL = 1,000,000,000 lamports)
    pub tickets_sold: u32,
}

#[account]
pub struct Ticket {
    pub owner: Pubkey,
    pub event: Pubkey,
}