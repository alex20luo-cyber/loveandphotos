import React, { useState, useEffect } from 'react';
import {
  Card,
  CardContent,
  Typography,
  Button,
  TextField,
  Box,
  Alert,
  CircularProgress,
  Divider,
  List,
  ListItem,
  ListItemText,
} from '@mui/material';
import { loadStripe, StripeElements, Elements, CardElement } from '@stripe/stripe-js';
import {
  ElementsConsumer,
  CardNumberElement,
  CardExpiryElement,
  CardCvcElement,
} from '@stripe/react-stripe-js';
import paymentService from '../../services/paymentService';

// Initialize Stripe
const stripePromise = loadStripe(process.env.REACT_APP_STRIPE_PUBLISHABLE_KEY || '');

interface PaymentFormProps {
  eventId: string;
  amount: number;
  basePrice: number;
  travelFees: number;
  onPaymentSuccess: () => void;
  onPaymentError: (error: string) => void;
}

interface EventDetails {
  event_type: string;
  event_date: string;
  location: string;
}

const PaymentForm: React.FC<PaymentFormProps> = ({
  eventId,
  amount,
  basePrice,
  travelFees,
  onPaymentSuccess,
  onPaymentError,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [eventDetails, setEventDetails] = useState<EventDetails | null>(null);

  useEffect(() => {
    // In a real app, you'd fetch event details here
    setEventDetails({
      event_type: 'Wedding Photography',
      event_date: '2024-06-15',
      location: 'New York, NY'
    });
  }, [eventId]);

  const handleSubmit = async (stripe: any, elements: any) => {
    if (!stripe || !elements) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const cardElement = elements.getElement(CardNumberElement);
      
      // Create payment method
      const { error: stripeError, paymentMethod } = await stripe.createPaymentMethod({
        type: 'card',
        card: cardElement,
      });

      if (stripeError) {
        setError(stripeError.message);
        setLoading(false);
        return;
      }

      // Create payment intent
      const paymentIntent = await paymentService.createPaymentIntent(
        eventId,
        paymentMethod.id
      );

      if (paymentIntent.success) {
        // Confirm payment
        const { error: confirmError } = await stripe.confirmCardPayment(
          paymentIntent.clientSecret
        );

        if (confirmError) {
          setError(confirmError.message);
        } else {
          onPaymentSuccess();
        }
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Payment failed';
      setError(errorMessage);
      onPaymentError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const taxRate = 0.1; // 10%
  const taxAmount = Math.round((basePrice + travelFees) * taxRate * 100) / 100;

  return (
    <Elements stripe={stripePromise}>
      <PaymentFormContent
        eventDetails={eventDetails}
        amount={amount}
        basePrice={basePrice}
        travelFees={travelFees}
        taxAmount={taxAmount}
        loading={loading}
        error={error}
        onSubmit={handleSubmit}
      />
    </Elements>
  );
};

interface PaymentFormContentProps {
  eventDetails: EventDetails | null;
  amount: number;
  basePrice: number;
  travelFees: number;
  taxAmount: number;
  loading: boolean;
  error: string | null;
  onSubmit: (stripe: any, elements: any) => Promise<void>;
}

const PaymentFormContent: React.FC<PaymentFormContentProps> = ({
  eventDetails,
  amount,
  basePrice,
  travelFees,
  taxAmount,
  loading,
  error,
  onSubmit,
}) => {
  return (
    <Card sx={{ maxWidth: 600, margin: '0 auto' }}>
      <CardContent>
        <Typography variant="h5" gutterBottom>
          Payment Details
        </Typography>

        {eventDetails && (
          <Box sx={{ mb: 3 }}>
            <Typography variant="h6" gutterBottom>
              Event Information
            </Typography>
            <List dense>
              <ListItem>
                <ListItemText 
                  primary="Event Type" 
                  secondary={eventDetails.event_type} 
                />
              </ListItem>
              <ListItem>
                <ListItemText 
                  primary="Date" 
                  secondary={eventDetails.event_date} 
                />
              </ListItem>
              <ListItem>
                <ListItemText 
                  primary="Location" 
                  secondary={eventDetails.location} 
                />
              </ListItem>
            </List>
          </Box>
        )}

        <Divider sx={{ my: 2 }} />

        <Typography variant="h6" gutterBottom>
          Payment Breakdown
        </Typography>
        <List dense>
          <ListItem>
            <ListItemText primary="Base Price" />
            <Typography>${basePrice.toFixed(2)}</Typography>
          </ListItem>
          <ListItem>
            <ListItemText primary="Travel Fees" />
            <Typography>${travelFees.toFixed(2)}</Typography>
          </ListItem>
          <ListItem>
            <ListItemText primary="Tax (10%)" />
            <Typography>${taxAmount.toFixed(2)}</Typography>
          </ListItem>
          <Divider />
          <ListItem>
            <ListItemText primary="Total Amount" />
            <Typography variant="h6" color="primary">
              ${amount.toFixed(2)}
            </Typography>
          </ListItem>
        </List>

        <Divider sx={{ my: 2 }} />

        <Typography variant="h6" gutterBottom>
          Payment Information
        </Typography>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <ElementsConsumer>
          {({ stripe, elements }) => (
            <form onSubmit={(e) => {
              e.preventDefault();
              onSubmit(stripe, elements);
            }}>
              <Box sx={{ mb: 2 }}>
                <Typography variant="subtitle2" gutterBottom>
                  Card Number
                </Typography>
                <CardNumberElement
                  options={{
                    style: {
                      base: {
                        fontSize: '16px',
                        color: '#424770',
                        '::placeholder': {
                          color: '#aab7c4',
                        },
                      },
                    },
                  }}
                />
              </Box>

              <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
                <Box sx={{ flex: 1 }}>
                  <Typography variant="subtitle2" gutterBottom>
                    Expiry Date
                  </Typography>
                  <CardExpiryElement
                    options={{
                      style: {
                        base: {
                          fontSize: '16px',
                          color: '#424770',
                          '::placeholder': {
                            color: '#aab7c4',
                          },
                        },
                      },
                    }}
                  />
                </Box>
                <Box sx={{ flex: 1 }}>
                  <Typography variant="subtitle2" gutterBottom>
                    CVC
                  </Typography>
                  <CardCvcElement
                    options={{
                      style: {
                        base: {
                          fontSize: '16px',
                          color: '#424770',
                          '::placeholder': {
                            color: '#aab7c4',
                          },
                        },
                      },
                    }}
                  />
                </Box>
              </Box>

              <Button
                type="submit"
                variant="contained"
                fullWidth
                disabled={loading || !stripe}
                sx={{ mt: 2 }}
              >
                {loading ? (
                  <CircularProgress size={24} color="inherit" />
                ) : (
                  `Pay $${amount.toFixed(2)}`
                )}
              </Button>
            </form>
          )}
        </ElementsConsumer>

        <Typography variant="caption" color="text.secondary" sx={{ mt: 2, display: 'block' }}>
          Your payment is secure and encrypted. We use Stripe for payment processing.
        </Typography>
      </CardContent>
    </Card>
  );
};

export default PaymentForm;
