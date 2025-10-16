import React, { useState, useEffect } from 'react';
import {
  Card,
  CardContent,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  Button,
  Box,
  Pagination,
  Alert,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
} from '@mui/material';
import {
  Receipt as ReceiptIcon,
  Refresh as RefreshIcon,
} from '@mui/icons-material';
import paymentService, { PaymentHistory, PaymentDetails } from '../../services/paymentService';

interface PaymentHistoryProps {
  onPaymentSelect?: (paymentId: string) => void;
}

const PaymentHistory: React.FC<PaymentHistoryProps> = ({ onPaymentSelect }) => {
  const [payments, setPayments] = useState<PaymentHistory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [selectedPayment, setSelectedPayment] = useState<PaymentDetails | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [refundDialogOpen, setRefundDialogOpen] = useState(false);
  const [refundReason, setRefundReason] = useState('');
  const [refundLoading, setRefundLoading] = useState(false);

  useEffect(() => {
    fetchPayments();
  }, [page]);

  const fetchPayments = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await paymentService.getPaymentHistory(page, 10);
      setPayments(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch payments');
    } finally {
      setLoading(false);
    }
  };

  const handlePaymentDetails = async (paymentId: string) => {
    try {
      const details = await paymentService.getPaymentDetails(paymentId);
      setSelectedPayment(details);
      setDetailsOpen(true);
      if (onPaymentSelect) {
        onPaymentSelect(paymentId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch payment details');
    }
  };

  const handleRefundRequest = async () => {
    if (!selectedPayment || !refundReason.trim()) return;

    try {
      setRefundLoading(true);
      await paymentService.requestRefund(selectedPayment.payment.id, refundReason);
      setRefundDialogOpen(false);
      setRefundReason('');
      fetchPayments(); // Refresh the list
      // Show success message
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to request refund');
    } finally {
      setRefundLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'success';
      case 'pending':
        return 'warning';
      case 'failed':
        return 'error';
      case 'canceled':
        return 'default';
      default:
        return 'default';
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const formatAmount = (amount: number) => {
    return `$${amount.toFixed(2)}`;
  };

  if (loading && !payments) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="200px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Card>
      <CardContent>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
          <Typography variant="h5">Payment History</Typography>
          <Button
            variant="outlined"
            startIcon={<RefreshIcon />}
            onClick={fetchPayments}
            disabled={loading}
          >
            Refresh
          </Button>
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        {payments && payments.payments.length === 0 ? (
          <Typography color="text.secondary" align="center" sx={{ py: 4 }}>
            No payments found
          </Typography>
        ) : (
          <>
            <TableContainer component={Paper} sx={{ mb: 2 }}>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Event</TableCell>
                    <TableCell>Date</TableCell>
                    <TableCell>Amount</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {payments?.payments.map((payment) => (
                    <TableRow key={payment.id} hover>
                      <TableCell>
                        <Box>
                          <Typography variant="subtitle2">
                            {payment.event_type}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {payment.location}
                          </Typography>
                        </Box>
                      </TableCell>
                      <TableCell>{formatDate(payment.created_at)}</TableCell>
                      <TableCell>{formatAmount(payment.amount)}</TableCell>
                      <TableCell>
                        <Chip
                          label={payment.status}
                          color={getStatusColor(payment.status) as any}
                          size="small"
                        />
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="outlined"
                          size="small"
                          startIcon={<ReceiptIcon />}
                          onClick={() => handlePaymentDetails(payment.id)}
                        >
                          Details
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>

            {payments && payments.pagination.totalPages > 1 && (
              <Box display="flex" justifyContent="center">
                <Pagination
                  count={payments.pagination.totalPages}
                  page={page}
                  onChange={(_, newPage) => setPage(newPage)}
                />
              </Box>
            )}
          </>
        )}
      </CardContent>

      {/* Payment Details Dialog */}
      <Dialog open={detailsOpen} onClose={() => setDetailsOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>Payment Details</DialogTitle>
        <DialogContent>
          {selectedPayment && (
            <Box>
              <Typography variant="h6" gutterBottom>
                Payment Information
              </Typography>
              <Table size="small">
                <TableBody>
                  <TableRow>
                    <TableCell><strong>Payment ID</strong></TableCell>
                    <TableCell>{selectedPayment.payment.id}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell><strong>Amount</strong></TableCell>
                    <TableCell>{formatAmount(selectedPayment.payment.amount)}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell><strong>Status</strong></TableCell>
                    <TableCell>
                      <Chip
                        label={selectedPayment.payment.status}
                        color={getStatusColor(selectedPayment.payment.status) as any}
                        size="small"
                      />
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell><strong>Event Type</strong></TableCell>
                    <TableCell>{selectedPayment.payment.event_type}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell><strong>Event Date</strong></TableCell>
                    <TableCell>{formatDate(selectedPayment.payment.event_date)}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell><strong>Location</strong></TableCell>
                    <TableCell>{selectedPayment.payment.location}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell><strong>Base Price</strong></TableCell>
                    <TableCell>{formatAmount(selectedPayment.payment.base_price)}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell><strong>Travel Fees</strong></TableCell>
                    <TableCell>{formatAmount(selectedPayment.payment.travel_fees)}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell><strong>Client</strong></TableCell>
                    <TableCell>
                      {selectedPayment.payment.client_first_name} {selectedPayment.payment.client_last_name}
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell><strong>Photographer</strong></TableCell>
                    <TableCell>
                      {selectedPayment.payment.talent_first_name} {selectedPayment.payment.talent_last_name}
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell><strong>Payment Date</strong></TableCell>
                    <TableCell>{formatDate(selectedPayment.payment.created_at)}</TableCell>
                  </TableRow>
                  {selectedPayment.payment.completed_at && (
                    <TableRow>
                      <TableCell><strong>Completed Date</strong></TableCell>
                      <TableCell>{formatDate(selectedPayment.payment.completed_at)}</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          {selectedPayment?.payment.status === 'completed' && (
            <Button
              color="error"
              onClick={() => setRefundDialogOpen(true)}
            >
              Request Refund
            </Button>
          )}
          <Button onClick={() => setDetailsOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Refund Request Dialog */}
      <Dialog open={refundDialogOpen} onClose={() => setRefundDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Request Refund</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Please provide a reason for your refund request. This will be reviewed by our team.
          </Typography>
          <TextField
            fullWidth
            multiline
            rows={4}
            label="Refund Reason"
            value={refundReason}
            onChange={(e) => setRefundReason(e.target.value)}
            placeholder="Please explain why you need a refund..."
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRefundDialogOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            color="error"
            onClick={handleRefundRequest}
            disabled={refundLoading || !refundReason.trim()}
          >
            {refundLoading ? <CircularProgress size={24} /> : 'Submit Request'}
          </Button>
        </DialogActions>
      </Dialog>
    </Card>
  );
};

export default PaymentHistory;
